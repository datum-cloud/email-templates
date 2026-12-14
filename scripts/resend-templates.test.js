// Unit tests for scripts/resend-templates.js. Run: node --test scripts/
const assert = require('node:assert/strict');
const test = require('node:test');
const {
  buildTemplate,
  findUnsupportedSyntax,
  pushOne,
  subjectToResend,
} = require('./resend-templates');

function fixture(overrides = {}) {
  return {
    baseName: 'user-thing',
    alias: 'user-thing',
    html: '<h1>Hi __placeholder_user_name__</h1><a href="__placeholder_action_url__">go</a> __placeholder_nick__',
    text: 'Hi __placeholder_user_name__ __placeholder_action_url__',
    previewProps: { UserName: 'Jo', ActionUrl: 'https://x', Nick: 'j' },
    explicitSubject: 'Welcome {{.UserName}}',
    optionalVars: new Set(),
    resendTemplate: false,
    ...overrides,
  };
}

test('converts tokens and subject to Resend syntax', () => {
  const t = buildTemplate(fixture());
  assert.deepEqual(t.errors, []);
  assert.equal(t.payload.subject, 'Welcome {{{UserName}}}');
  assert.match(t.payload.html, /href="\{\{\{ActionUrl\}\}\}"/);
  assert.equal(t.payload.text, 'Hi {{{UserName}}} {{{ActionUrl}}}');
  assert.equal(t.payload.alias, 'user-thing');
});

test('required variables have no fallback; html-only and optional ones get ""', () => {
  const t = buildTemplate(fixture());
  const byKey = Object.fromEntries(t.payload.variables.map((v) => [v.key, v]));
  assert.deepEqual(byKey.UserName, { key: 'UserName', type: 'string' });
  // Nick is only in the HTML body, so milo infers it optional.
  assert.deepEqual(byKey.Nick, {
    key: 'Nick',
    type: 'string',
    fallback_value: '',
  });

  const opt = buildTemplate(fixture({ optionalVars: new Set(['UserName']) }));
  assert.equal(
    opt.payload.variables.find((v) => v.key === 'UserName').fallback_value,
    '',
  );
});

test('rejects Go template logic', () => {
  const t = buildTemplate(
    fixture({ html: '{{if .Nick}}__placeholder_nick__{{end}}' }),
  );
  assert.ok(t.errors.some((e) => e.includes('{{if .Nick}}')));
  assert.ok(t.errors.some((e) => e.includes('{{end}}')));
});

test('rejects undeclared variables and leftover tokens', () => {
  assert.deepEqual(findUnsupportedSyntax('{{{Other}}}', new Set(['A'])), [
    'undeclared variable {{{Other}}}',
  ]);
  assert.deepEqual(findUnsupportedSyntax('__placeholder_foo__', new Set()), [
    'unreplaced export placeholder token',
  ]);
  assert.deepEqual(subjectToResend('a {{ .B }} c'), 'a {{{B}}} c');
});

test('rejects reserved variable names, warns on case-only matches', () => {
  const exact = buildTemplate(
    fixture({
      previewProps: { EMAIL: 'a' },
      explicitSubject: 'x',
      html: '__placeholder_e_m_a_i_l__',
      text: '',
    }),
  );
  assert.ok(exact.errors.some((e) => e.includes('reserved')));
  const ci = buildTemplate(
    fixture({
      previewProps: { Email: 'a' },
      html: '__placeholder_email__',
      text: '',
      explicitSubject: 'x',
    }),
  );
  assert.deepEqual(ci.errors, []);
  assert.equal(ci.warnings.length, 1);
});

function stubRequest(responses) {
  const calls = [];
  const fn = async (method, urlPath, body) => {
    calls.push([method, urlPath, body]);
    const r = responses.shift();
    if (r instanceof Error) throw r;
    return r || { status: 200, json: {} };
  };
  fn.calls = calls;
  return fn;
}

test('push creates and publishes a missing template', async () => {
  const t = buildTemplate(fixture());
  const req = stubRequest([{ status: 404, json: null }]);
  assert.equal(await pushOne(req, t), 'created and published');
  assert.deepEqual(
    req.calls.map((c) => `${c[0]} ${c[1]}`),
    [
      'GET /templates/user-thing',
      'POST /templates',
      'POST /templates/user-thing/publish',
    ],
  );
  assert.equal(req.calls[1][2].alias, 'user-thing');
});

test('push skips an unchanged published template', async () => {
  const t = buildTemplate(fixture());
  const remote = { ...t.payload, has_unpublished_versions: false };
  const req = stubRequest([{ status: 200, json: remote }]);
  assert.equal(await pushOne(req, t), 'unchanged');
  assert.equal(req.calls.length, 1);
});

test('push updates and publishes a drifted template', async () => {
  const t = buildTemplate(fixture());
  const remote = { ...t.payload, html: 'edited in dashboard' };
  const req = stubRequest([{ status: 200, json: remote }]);
  assert.equal(await pushOne(req, t), 'updated (html) and published');
  assert.equal(req.calls[1][0], 'PATCH');
  assert.equal(req.calls[1][2].alias, undefined);
  assert.equal(req.calls[2][1], '/templates/user-thing/publish');
});
