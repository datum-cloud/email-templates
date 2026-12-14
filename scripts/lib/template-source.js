/*
 Shared parsing for the two outputs built from the same exported templates:
   - scripts/generate-yaml.js  -> Milo EmailTemplate CRDs (Go template syntax)
   - scripts/resend-templates.js -> Resend hosted templates (Resend syntax)

 Both read emails/*.tsx for the literal PreviewProps object and the static
 `.Subject` / `.OptionalVariables` / `.ResendTemplate` declarations, then swap
 the placeholder tokens that scripts/export-emails.ts rendered into
 out-html/ and out-text/. Keeping this in one module means the variable list
 and the required/optional decision cannot drift between the two outputs.
*/

const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..', '..');
const EMAILS_DIR = path.join(ROOT, 'emails');
const OUT_HTML_DIR = path.join(ROOT, 'out-html');
const OUT_TEXT_DIR = path.join(ROOT, 'out-text');

function readFileSafe(p) {
  try {
    return fs.readFileSync(p, 'utf8');
  } catch {
    return null;
  }
}

function listTopLevelEmailTsx() {
  return fs
    .readdirSync(EMAILS_DIR, { withFileTypes: true })
    .filter((e) => e.isFile() && e.name.endsWith('.tsx'))
    .map((e) => path.join(EMAILS_DIR, e.name))
    .sort();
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
    props[km[1]] = km[3];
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
  // degraded send into no send at all. In the Resend output an optional
  // variable gets an empty fallback_value, so an absent value renders blank.
  const re = /\.OptionalVariables\s*=\s*\[([\s\S]*?)\]\s*;/m;
  const m = tsxContent.match(re);
  if (!m) return new Set();
  const names = [...m[1].matchAll(/(["'])([A-Za-z][A-Za-z0-9_]*)\1/g)].map(
    (x) => x[2],
  );
  return new Set(names);
}

function extractResendTemplateOptIn(tsxContent) {
  // Matches: Component.ResendTemplate = true;
  //
  // Opt-in, per template, for emitting `spec.providerTemplateRef` into the
  // Milo EmailTemplate. Once milo and resend-provider support the field,
  // adding it switches that template from inline rendering to the Resend
  // hosted template, so it is the rollout switch and must stay per template.
  // The Resend template itself is pushed for every template regardless.
  return /\.ResendTemplate\s*=\s*true\s*;/m.test(tsxContent);
}

function placeholderToken(key) {
  // Must match the token scripts/export-emails.ts renders for each prop.
  const tokenKey = String(key)
    .replace(/([a-z0-9])([A-Z])/g, '$1_$2')
    .replace(/[^a-zA-Z0-9_]/g, '_')
    .toLowerCase();
  return `__placeholder_${tokenKey}__`;
}

function escapeForRegex(literal) {
  return literal.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Replace each prop's placeholder token with `format(key)`.
 *
 * Only the deterministic token the exporter rendered in place of the prop is
 * matched, never the literal preview value: a blind substring replace of a
 * short value (e.g. '15') used to corrupt unrelated CSS such as rgb(156,...).
 */
function replacePlaceholders(content, previewProps, format) {
  let result = content;
  for (const [key, value] of Object.entries(previewProps)) {
    if (!value) continue;
    const token = placeholderToken(key);
    for (const pat of [token, token.toUpperCase()]) {
      result = result.replace(
        new RegExp(escapeForRegex(pat), 'g'),
        format(key),
      );
    }
  }
  return result;
}

function stripHtml(s) {
  return s
    .replace(/<[^>]+>/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractSubjectFromHtml(html) {
  // naive: first <h1> or <h2>
  const h1 = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
  if (h1) return stripHtml(h1[1]).trim();
  const h2 = html.match(/<h2[^>]*>([\s\S]*?)<\/h2>/i);
  if (h2) return stripHtml(h2[1]).trim();
  return 'Notification';
}

/**
 * Load one template: its source declarations plus the exported HTML and
 * text with placeholder tokens still in place. Returns null (with a warning)
 * when the export is missing.
 */
function loadTemplate(tsxPath) {
  const baseName = path.basename(tsxPath, '.tsx');
  const tsx = readFileSafe(tsxPath);
  const html = readFileSafe(path.join(OUT_HTML_DIR, `${baseName}.html`));
  const text = readFileSafe(path.join(OUT_TEXT_DIR, `${baseName}.txt`));
  if (!tsx || !html || !text) {
    console.warn(`Skipping ${baseName}: missing exported html/text or source.`);
    return null;
  }
  return {
    baseName,
    // Stable Resend alias. The same alias exists in each environment's Resend
    // account, so the EmailTemplate YAML stays identical across environments.
    alias: baseName,
    tsx,
    html,
    text,
    previewProps: extractPreviewProps(tsx),
    explicitSubject: extractExplicitSubject(tsx),
    optionalVars: extractOptionalVariables(tsx),
    resendTemplate: extractResendTemplateOptIn(tsx),
  };
}

/**
 * Variables with milo's required/optional inference, computed against the
 * Go-syntax bodies. milo's EmailTemplate admission webhook rejects any
 * template whose required variable is not referenced in BOTH htmlBody and
 * textBody (pkg/email/templating/{html,text}validator.go), so a variable is
 * required exactly when both bodies reference it and it is not declared
 * optional.
 */
function inferVariables(template, goHtml, goText) {
  return Object.keys(template.previewProps).map((key) => {
    const ref = `{{.${key}}}`;
    return {
      name: key,
      required:
        !template.optionalVars.has(key) &&
        goHtml.includes(ref) &&
        goText.includes(ref),
      type: 'string',
    };
  });
}

module.exports = {
  ROOT,
  extractSubjectFromHtml,
  inferVariables,
  listTopLevelEmailTsx,
  loadTemplate,
  replacePlaceholders,
};
