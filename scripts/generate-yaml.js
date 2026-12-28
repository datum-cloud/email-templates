#!/usr/bin/env node
/*
 Generates YAML EmailTemplate CRDs from exported HTML/text, replacing
 PreviewProps literal values with Go template placeholders ({{.prop}}).

 Usage:
   node scripts/generate-yaml.js

 Requirements:
   - Run `pnpm export:custom` first so out-html/ and out-text/ exist
   - Each email file in `emails/` should define `Component.PreviewProps = { ... }`
*/

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const EMAILS_DIR = path.join(ROOT, 'emails');
const OUT_HTML_DIR = path.join(ROOT, 'out-html');
const OUT_TEXT_DIR = path.join(ROOT, 'out-text');
const OUT_YAML_DIR = path.join(ROOT, 'out-yaml');
const BUNDLE_DIR = path.join(ROOT, 'config', 'email-templates');

function readFileSafe(p) {
  try {
    return fs.readFileSync(p, 'utf8');
  } catch {
    return null;
  }
}

function ensureDir(p) {
  if (!fs.existsSync(p)) fs.mkdirSync(p, { recursive: true });
}

function listTopLevelEmailTsx() {
  const entries = fs.readdirSync(EMAILS_DIR, { withFileTypes: true });
  return entries
    .filter(
      (e) =>
        e.isFile() &&
        e.name.endsWith('.tsx') &&
        e.name !== 'index.ts' &&
        // skip folders like components/, layouts/, config/
        true,
    )
    .map((e) => path.join(EMAILS_DIR, e.name));
}

/**
 * Reads each template's source and its exported bodies. Throws if any template
 * has no export: leaving it out would drop it from kustomization.yaml and prune
 * its YAML, and Flux would then delete the live EmailTemplate.
 */
function readTemplates() {
  const files = listTopLevelEmailTsx();
  if (files.length === 0) {
    throw new Error('No email templates found in emails/*.tsx');
  }

  const templates = files.map((tsxPath) => {
    const baseName = path.basename(tsxPath, '.tsx');
    return {
      baseName,
      tsx: readFileSafe(tsxPath),
      html: readFileSafe(path.join(OUT_HTML_DIR, `${baseName}.html`)),
      text: readFileSafe(path.join(OUT_TEXT_DIR, `${baseName}.txt`)),
    };
  });

  const missing = templates.filter((t) => !t.tsx || !t.html || !t.text);
  if (missing.length > 0) {
    throw new Error(
      `No exported html/text for: ${missing.map((t) => t.baseName).join(', ')}. Run \`pnpm generate:all\`; the bundle was not changed.`,
    );
  }
  return templates;
}

function extractPreviewProps(tsxContent) {
  // Match: Something.PreviewProps = { ... } as SomethingProps;
  const re = /\.PreviewProps\s*=\s*\{([\s\S]*?)\}\s*as\s*[A-Za-z0-9_]+\s*;/m;
  const m = tsxContent.match(re);
  if (!m) return {};
  const body = m[1];
  const props = {};
  // Capture key: 'value' or "value"
  const kvRe = /(\w+)\s*:\s*(["'])([\s\S]*?)\2\s*,?/g;
  let km;
  while ((km = kvRe.exec(body)) !== null) {
    const key = km[1];
    const val = km[3];
    props[key] = val;
  }
  return props;
}

function extractExplicitSubject(tsxContent) {
  // Matches: Component.Subject = "...";
  const re = /\.[Ss]ubject\s*=\s*(["'])([\s\S]*?)\1\s*;/m;
  const m = tsxContent.match(re);
  return m ? m[2].trim() : null;
}

function extractOptionalVariables(tsxContent) {
  // Matches: Component.OptionalVariables = ['PasskeyName'];
  //
  // Escape hatch for a variable that IS rendered but MAY be absent at send time.
  // Without it, `required` below is inferred purely from whether the variable is
  // referenced in both bodies — and milo rejects an Email CR that omits a
  // required variable at admission (pkg/email/templating/emailvalidator.go,
  // ValidateEmailVariables), so an inferred-required optional field turns every
  // degraded send into no send at all. Pair this with a Go `{{if .Name}}` guard
  // around the markup, or an absent value renders as blank/`<no value>`.
  const re = /\.OptionalVariables\s*=\s*\[([\s\S]*?)\]\s*;/m;
  const m = tsxContent.match(re);
  if (!m) return new Set();
  const names = [...m[1].matchAll(/(["'])([A-Za-z][A-Za-z0-9_]*)\1/g)].map(
    (x) => x[2],
  );
  return new Set(names);
}

function escapeForRegex(literal) {
  return literal.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function replacePreviewValuesWithPlaceholders(content, previewProps) {
  let result = content;
  for (const [key, value] of Object.entries(previewProps)) {
    if (!value) continue;
    // Match only the deterministic placeholder token the exporter rendered
    // in place of this prop's real value (export-emails.ts replaces every
    // PreviewProps value with its token before rendering, so the literal
    // value itself never legitimately appears in out-html/out-text).
    //
    // Do NOT also match String(value) here: that used to be a second,
    // defensive pattern, but it is a blind substring replace across the
    // *entire* rendered document, not scoped to where the prop is actually
    // used. Any short/numeric preview value that happens to be a substring
    // of unrelated rendered CSS (a hex-to-rgb color component, a
    // font-weight, a pixel size, ...) got corrupted into a Go template
    // placeholder too — e.g. ExpiryMinutes: '15' colliding with the '156' in
    // Canyon Clay's rgb(156,121,121), breaking the button/link color for
    // every real send. Several templates carry a stale comment picking a
    // "collision-free" preview value for exactly this reason; the token
    // match below is namespaced (`__placeholder_..._`) and can't collide
    // with incidental content, so no preview value needs to dodge anything.
    const tokenKey = String(key)
      .replace(/([a-z0-9])([A-Z])/g, '$1_$2')
      .replace(/[^a-zA-Z0-9_]/g, '_')
      .toLowerCase();
    const token = `__placeholder_${tokenKey}__`;

    const patterns = [token, token.toUpperCase()];
    for (const pat of patterns) {
      const re = new RegExp(escapeForRegex(pat), 'g');
      result = result.replace(re, `{{.${key}}}`);
    }
  }
  return result;
}

function extractSubjectFromHtml(html) {
  // naive: first <h1> or <h2>
  const h1 = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
  if (h1) return stripHtml(h1[1]).trim();
  const h2 = html.match(/<h2[^>]*>([\s\S]*?)<\/h2>/i);
  if (h2) return stripHtml(h2[1]).trim();
  // fallback to title-like text
  return 'Notification';
}

function stripHtml(s) {
  return s
    .replace(/<[^>]+>/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function toMetadataName(baseName) {
  // baseName is like user-invitation -> userinvitationemailtemplate
  const compact = baseName.replace(/-/g, '');
  return `emailtemplates.notification.miloapis.com-${compact}emailtemplate`;
}

function wrapYamlBlock(label, content, indent = '  ') {
  // Indent each line by two spaces for YAML block scalars
  const indented = content
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((line) => `${indent}  ${line}`)
    .join('\n');
  return `${indent}${label}: |\n${indented}\n`;
}

function generateYaml({ baseName, subject, html, text, variables = [] }) {
  const parts = [];
  parts.push('apiVersion: notification.miloapis.com/v1alpha1');
  parts.push('kind: EmailTemplate');
  parts.push('metadata:');
  parts.push(`  name: ${toMetadataName(baseName)}`);
  parts.push('spec:');
  parts.push(`  subject: "${subject.replace(/"/g, '\\"')}"`);
  parts.push(wrapYamlBlock('htmlBody', html));
  parts.push(wrapYamlBlock('textBody', text));

  if (variables.length > 0) {
    parts.push('  variables:');
    for (const variable of variables) {
      parts.push(`  - name: "${variable.name}"`);
      parts.push(`    required: ${variable.required ? 'true' : 'false'}`);
      parts.push(`    type: "${variable.type}"`);
    }
  }

  return `${parts.join('\n')}\n`;
}

function pruneOrphanedYaml(currentFileNames) {
  // Deleting emails/*.tsx leaves its generated YAML behind with no diff to
  // catch in verify-bundle-up-to-date: kustomization.yaml's resource list is
  // rebuilt fresh each run, but the orphaned *-emailtemplate.yaml itself was
  // never deleted. Remove any such file that doesn't match a template this
  // run just generated (see #170).
  const keep = new Set(currentFileNames);
  const entries = fs.readdirSync(BUNDLE_DIR, { withFileTypes: true });
  for (const entry of entries) {
    if (!entry.isFile() || !entry.name.endsWith('-emailtemplate.yaml')) {
      continue;
    }
    if (keep.has(entry.name)) continue;
    fs.unlinkSync(path.join(BUNDLE_DIR, entry.name));
    console.log(
      `Removed orphaned ${path.relative(ROOT, path.join(BUNDLE_DIR, entry.name))} (no matching emails/*.tsx)`,
    );
  }
}

function writeKustomization(fileNames) {
  // Plain Kustomization (not a Component) so Flux can build this bundle
  // standalone as the root of its own OCIRepository/Kustomization, without
  // needing to be composed in via another repo's `components:` list.
  const lines = [
    'apiVersion: kustomize.config.k8s.io/v1beta1',
    'kind: Kustomization',
    '',
    'resources:',
    ...fileNames.sort().map((name) => `  - ${name}`),
    '',
  ];
  fs.writeFileSync(
    path.join(BUNDLE_DIR, 'kustomization.yaml'),
    lines.join('\n'),
    'utf8',
  );
}

function main() {
  // Read everything before writing, so a failure leaves the bundle untouched.
  const templates = readTemplates();
  ensureDir(OUT_YAML_DIR);
  ensureDir(BUNDLE_DIR);

  const bundleFileNames = [];
  for (const { baseName, tsx, html, text } of templates) {
    const previewProps = extractPreviewProps(tsx);
    const htmlRepl = replacePreviewValuesWithPlaceholders(html, previewProps);
    const textRepl = replacePreviewValuesWithPlaceholders(text, previewProps);
    const explicitSubject = extractExplicitSubject(tsx);
    const subject = explicitSubject || extractSubjectFromHtml(htmlRepl);

    // Convert PreviewProps to variables format. milo's EmailTemplate
    // admission webhook rejects any template whose required variable is not
    // referenced in BOTH htmlBody and textBody (see milo
    // pkg/email/templating/{html,text}validator.go), and a rejected template
    // strands Flux on the previous bundle. Variables a template declares but
    // never renders (declared so producers may still send them) must
    // therefore be emitted as optional.
    const optionalVars = extractOptionalVariables(tsx);
    const variables = Object.keys(previewProps).map((key) => {
      const ref = `{{.${key}}}`;
      return {
        name: key,
        // Optional by explicit declaration, else inferred: required exactly when
        // the variable is referenced in BOTH bodies (milo's html/text validators
        // reject a required variable that either body fails to reference).
        required:
          !optionalVars.has(key) &&
          htmlRepl.includes(ref) &&
          textRepl.includes(ref),
        type: 'string',
      };
    });

    const yaml = generateYaml({
      baseName,
      subject,
      html: htmlRepl,
      text: textRepl,
      variables,
    });
    const fileName = `${baseName.replace(/-/g, '')}-emailtemplate.yaml`;
    const outPath = path.join(OUT_YAML_DIR, fileName);
    fs.writeFileSync(outPath, yaml, 'utf8');
    fs.writeFileSync(path.join(BUNDLE_DIR, fileName), yaml, 'utf8');
    console.log(`Generated ${path.relative(ROOT, outPath)}`);
    bundleFileNames.push(fileName);
  }

  pruneOrphanedYaml(bundleFileNames);
  writeKustomization(bundleFileNames);
  console.log(
    `Generated ${path.relative(ROOT, path.join(BUNDLE_DIR, 'kustomization.yaml'))}`,
  );
}

try {
  main();
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
