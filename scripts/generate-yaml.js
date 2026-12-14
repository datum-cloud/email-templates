#!/usr/bin/env node
/*
 Generates YAML EmailTemplate CRDs from exported HTML/text, replacing
 PreviewProps literal values with Go template placeholders ({{.prop}}).

 Usage:
   node scripts/generate-yaml.js

 Requirements:
   - Run `pnpm export:all` first so out-html/ and out-text/ exist
   - Each email file in `emails/` should define `Component.PreviewProps = { ... }`
*/

const fs = require('fs');
const path = require('path');
const {
  ROOT,
  extractSubjectFromHtml,
  inferVariables,
  listTopLevelEmailTsx,
  loadTemplate,
  replacePlaceholders,
} = require('./lib/template-source');

const OUT_YAML_DIR = path.join(ROOT, 'out-yaml');
const BUNDLE_DIR = path.join(ROOT, 'config', 'email-templates');

function ensureDir(p) {
  if (!fs.existsSync(p)) fs.mkdirSync(p, { recursive: true });
}

const toGo = (key) => `{{.${key}}}`;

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

function generateYaml({
  baseName,
  subject,
  html,
  text,
  variables = [],
  providerTemplateRef,
}) {
  const parts = [];
  parts.push('apiVersion: notification.miloapis.com/v1alpha1');
  parts.push('kind: EmailTemplate');
  parts.push('metadata:');
  parts.push(`  name: ${toMetadataName(baseName)}`);
  parts.push('spec:');
  if (providerTemplateRef) {
    // Opted in with `Component.ResendTemplate = true`: resend-provider sends
    // the Resend hosted template with this alias instead of rendering the
    // inline bodies below. The inline bodies stay as the generic/OSS path and
    // the rollback (delete the opt-in to return to inline rendering).
    parts.push('  providerTemplateRef:');
    parts.push(`    id: "${providerTemplateRef}"`);
  }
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
  ensureDir(OUT_YAML_DIR);
  ensureDir(BUNDLE_DIR);
  const files = listTopLevelEmailTsx();
  if (files.length === 0) {
    console.warn('No email templates found in emails/*.tsx');
  }

  const bundleFileNames = [];
  let generated = 0;
  for (const tsxPath of files) {
    const template = loadTemplate(tsxPath);
    if (!template) continue;
    const { baseName, previewProps, explicitSubject } = template;

    const htmlRepl = replacePlaceholders(template.html, previewProps, toGo);
    const textRepl = replacePlaceholders(template.text, previewProps, toGo);
    const subject = explicitSubject || extractSubjectFromHtml(htmlRepl);
    const variables = inferVariables(template, htmlRepl, textRepl);

    const yaml = generateYaml({
      baseName,
      subject,
      html: htmlRepl,
      text: textRepl,
      variables,
      providerTemplateRef: template.resendTemplate ? template.alias : undefined,
    });
    const fileName = `${baseName.replace(/-/g, '')}-emailtemplate.yaml`;
    const outPath = path.join(OUT_YAML_DIR, fileName);
    fs.writeFileSync(outPath, yaml, 'utf8');
    fs.writeFileSync(path.join(BUNDLE_DIR, fileName), yaml, 'utf8');
    console.log(`Generated ${path.relative(ROOT, outPath)}`);
    bundleFileNames.push(fileName);
    generated++;
  }

  if (generated === 0) {
    console.warn(
      'No YAML files generated. Ensure you have run `pnpm export:all`.',
    );
  } else {
    pruneOrphanedYaml(bundleFileNames);
    writeKustomization(bundleFileNames);
    console.log(
      `Generated ${path.relative(ROOT, path.join(BUNDLE_DIR, 'kustomization.yaml'))}`,
    );
  }
}

main();
