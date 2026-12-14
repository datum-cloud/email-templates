#!/usr/bin/env node
/*
 Builds a Resend hosted template for every emails/*.tsx and, with --push,
 creates or updates it in one Resend account under a stable alias, then
 publishes it.

 Usage:
   node scripts/resend-templates.js                 # dry run: build, validate, print the plan
   RESEND_API_KEY=... node scripts/resend-templates.js --push
   node scripts/resend-templates.js --only user-welcome[,user-approved]

 Requirements:
   - Run `pnpm export:custom` first so out-html/ and out-text/ exist.
   - --push reads the key from RESEND_API_KEY only. The key needs full
     access: a sending-only key cannot manage templates. One Resend account
     per environment, so each alias resolves per environment and the Milo
     EmailTemplate YAML stays identical everywhere.

 The dry run makes no network call. It writes each payload to out-resend/
 for inspection and fails when a template cannot be expressed in Resend's
 variable syntax (for example a Go `{{if}}` guard).

 Resend's dashboard is not the source of truth: this repo is. A dashboard
 edit is overwritten by the next push.
*/

const fs = require('node:fs');
const path = require('node:path');
const {
  ROOT,
  extractSubjectFromHtml,
  inferVariables,
  listTopLevelEmailTsx,
  loadTemplate,
  replacePlaceholders,
} = require('./lib/template-source');

const OUT_RESEND_DIR = path.join(ROOT, 'out-resend');
const API_BASE = 'https://api.resend.com';
// Resend's default rate limit is a few requests per second per team.
const REQUEST_SPACING_MS = 600;
const MAX_RETRIES = 5;
const MAX_VARIABLES = 50;
// Names Resend reserves for contact data. Compared case-insensitively here
// because the docs do not say whether Resend's check is case-sensitive.
const RESERVED_KEYS = [
  'FIRST_NAME',
  'LAST_NAME',
  'EMAIL',
  'UNSUBSCRIBE_URL',
  'RESEND_UNSUBSCRIBE_URL',
  'contact',
  'this',
];

const toGo = (key) => `{{.${key}}}`;
const toResend = (key) => `{{{${key}}}}`;

/** Convert a Go-syntax subject (`{{.Key}}`) to Resend syntax. */
function subjectToResend(goSubject) {
  return goSubject.replace(/\{\{\s*\.([A-Za-z][A-Za-z0-9_]*)\s*\}\}/g, (_, k) =>
    toResend(k),
  );
}

/**
 * Every `{{` left in a body must be a declared `{{{Key}}}`. Anything else is
 * Go template syntax that Resend cannot evaluate: `{{if}}`, `{{range}}`, a
 * stray `{{.Key}}`, or a leftover export token.
 */
function findUnsupportedSyntax(content, declared) {
  const problems = [];
  const stripped = content.replace(
    /\{\{\{([A-Za-z][A-Za-z0-9_]*)\}\}\}/g,
    (match, key) => {
      if (!declared.has(key)) problems.push(`undeclared variable ${match}`);
      return '';
    },
  );
  for (const m of stripped.matchAll(/\{\{/g)) {
    const snippet = stripped.slice(m.index, m.index + 40).split('\n')[0];
    problems.push(`unsupported template syntax ${JSON.stringify(snippet)}`);
  }
  if (/__placeholder_[a-z0-9_]+__/i.test(content)) {
    problems.push('unreplaced export placeholder token');
  }
  return problems;
}

/** Build the Resend create/update payload for one template. */
function buildTemplate(template) {
  const { baseName, alias, previewProps, explicitSubject } = template;

  // Same variable list and required/optional decision as the Milo YAML.
  const goHtml = replacePlaceholders(template.html, previewProps, toGo);
  const goText = replacePlaceholders(template.text, previewProps, toGo);
  const goSubject = explicitSubject || extractSubjectFromHtml(goHtml);
  const variables = inferVariables(template, goHtml, goText);

  const html = replacePlaceholders(template.html, previewProps, toResend);
  const text = replacePlaceholders(template.text, previewProps, toResend);
  const subject = subjectToResend(goSubject);

  const errors = [];
  const warnings = [];
  const declared = new Set(variables.map((v) => v.name));
  for (const [field, content] of [
    ['subject', subject],
    ['html', html],
    ['text', text],
  ]) {
    for (const p of findUnsupportedSyntax(content, declared)) {
      errors.push(`${field}: ${p}`);
    }
  }
  if (variables.length > MAX_VARIABLES) {
    errors.push(
      `${variables.length} variables, Resend allows ${MAX_VARIABLES} per template`,
    );
  }
  for (const v of variables) {
    const hit = RESERVED_KEYS.find((r) => r === v.name);
    const ciHit = RESERVED_KEYS.find(
      (r) => r.toLowerCase() === v.name.toLowerCase(),
    );
    if (hit) errors.push(`variable ${v.name} is a Resend reserved name`);
    else if (ciHit) {
      warnings.push(
        `variable ${v.name} differs only in case from Resend reserved name ${ciHit}`,
      );
    }
  }

  const payload = {
    name: baseName,
    alias,
    subject,
    html,
    text,
    // Resend fails a send that omits a variable with no fallback, which
    // matches milo's required check. An optional variable gets an empty
    // fallback so an absent value renders blank, as `{{if}}`-free inline
    // templates already do when the producer sends "".
    variables: variables.map((v) =>
      v.required
        ? { key: v.name, type: 'string' }
        : { key: v.name, type: 'string', fallback_value: '' },
    ),
  };
  return { alias, payload, variables, errors, warnings };
}

// ---------------------------------------------------------------------------
// Resend API

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function createClient(apiKey) {
  let last = 0;
  return async function request(method, urlPath, body) {
    for (let attempt = 0; ; attempt++) {
      const wait = last + REQUEST_SPACING_MS - Date.now();
      if (wait > 0) await sleep(wait);
      last = Date.now();
      const res = await fetch(`${API_BASE}${urlPath}`, {
        method,
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
          'User-Agent': 'email-templates-ci',
        },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      if (res.status === 429 && attempt < MAX_RETRIES) {
        const retryAfter = Number(res.headers.get('retry-after')) || 1;
        await sleep(retryAfter * 1000);
        continue;
      }
      const raw = await res.text();
      let json = null;
      try {
        json = raw ? JSON.parse(raw) : null;
      } catch {
        json = null;
      }
      if (res.ok || res.status === 404) return { status: res.status, json };
      // Only the response body is reported; it never contains the key.
      const message = json?.message || raw.slice(0, 300);
      throw new Error(`${method} ${urlPath} -> HTTP ${res.status}: ${message}`);
    }
  };
}

function normalizeVariables(vars) {
  return (vars || [])
    .map((v) => ({
      key: v.key,
      type: v.type,
      fallback_value: v.fallback_value === undefined ? null : v.fallback_value,
    }))
    .sort((a, b) => a.key.localeCompare(b.key));
}

/** Fields of the remote template that differ from the payload. */
function diffRemote(remote, payload) {
  const changed = [];
  for (const field of ['name', 'subject', 'html', 'text']) {
    if ((remote[field] ?? '') !== payload[field]) changed.push(field);
  }
  if (
    JSON.stringify(normalizeVariables(remote.variables)) !==
    JSON.stringify(normalizeVariables(payload.variables))
  ) {
    changed.push('variables');
  }
  return changed;
}

async function pushOne(request, { alias, payload }) {
  const ref = `/templates/${encodeURIComponent(alias)}`;
  const existing = await request('GET', ref);
  if (existing.status === 404) {
    await request('POST', '/templates', payload);
    await request('POST', `${ref}/publish`);
    return 'created and published';
  }
  const changed = diffRemote(existing.json || {}, payload);
  if (changed.length > 0) {
    const { alias: _alias, ...update } = payload;
    await request('PATCH', ref, update);
  }
  if (changed.length > 0 || existing.json?.has_unpublished_versions) {
    await request('POST', `${ref}/publish`);
    return changed.length > 0
      ? `updated (${changed.join(', ')}) and published`
      : 'published pending version';
  }
  return 'unchanged';
}

// ---------------------------------------------------------------------------

function parseArgs(argv) {
  const args = { push: false, only: null };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--push') args.push = true;
    else if (argv[i] === '--only') {
      args.only = new Set((argv[++i] || '').split(',').filter(Boolean));
    } else if (argv[i] === '--help' || argv[i] === '-h') {
      args.help = true;
    } else {
      throw new Error(`unknown argument ${argv[i]}`);
    }
  }
  return args;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    console.log(
      'usage: node scripts/resend-templates.js [--push] [--only alias[,alias]]',
    );
    return;
  }

  let templates = listTopLevelEmailTsx()
    .map(loadTemplate)
    .filter(Boolean)
    .map(buildTemplate);
  if (args.only) {
    const unknown = [...args.only].filter(
      (a) => !templates.some((t) => t.alias === a),
    );
    if (unknown.length)
      throw new Error(`--only: unknown ${unknown.join(', ')}`);
    templates = templates.filter((t) => args.only.has(t.alias));
  }
  if (templates.length === 0) {
    throw new Error('no templates found; run `pnpm export:custom` first');
  }

  fs.mkdirSync(OUT_RESEND_DIR, { recursive: true });
  let failed = 0;
  for (const t of templates) {
    fs.writeFileSync(
      path.join(OUT_RESEND_DIR, `${t.alias}.json`),
      `${JSON.stringify(t.payload, null, 2)}\n`,
    );
    const vars = t.variables
      .map((v) => (v.required ? v.name : `${v.name}?`))
      .join(', ');
    console.log(`${t.alias}: ${vars || '(no variables)'}`);
    for (const w of t.warnings) console.log(`  warning: ${w}`);
    for (const e of t.errors) console.log(`  error: ${e}`);
    if (t.errors.length) failed++;
  }
  if (failed) {
    throw new Error(
      `${failed} template(s) cannot be expressed as Resend templates`,
    );
  }
  console.log(
    `\n${templates.length} template(s) valid; payloads in ${path.relative(ROOT, OUT_RESEND_DIR)}/ ('?' = optional, empty fallback)`,
  );

  if (!args.push) {
    console.log(
      'Dry run: nothing sent. Pass --push to create/update in Resend.',
    );
    return;
  }

  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey)
    throw new Error('--push needs RESEND_API_KEY in the environment');
  const request = createClient(apiKey);
  for (const t of templates) {
    try {
      console.log(`${t.alias}: ${await pushOne(request, t)}`);
    } catch (err) {
      console.log(`${t.alias}: FAILED ${err.message}`);
      failed++;
    }
  }
  if (failed) throw new Error(`${failed} template(s) failed to push`);
}

module.exports = {
  buildTemplate,
  findUnsupportedSyntax,
  pushOne,
  subjectToResend,
};

if (require.main === module) {
  main().catch((err) => {
    console.error(`resend-templates: ${err.message}`);
    process.exit(1);
  });
}
