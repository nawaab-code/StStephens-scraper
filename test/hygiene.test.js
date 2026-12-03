/** Guards for the rules of a public repository that handles student credentials. */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');

function trackedFiles() {
  try {
    return execFileSync('git', ['ls-files', '-co', '--exclude-standard'], { cwd: ROOT, encoding: 'utf8' }).split('\n').filter(Boolean);
  } catch {
    return null; // not a git checkout (a packed copy): nothing to check
  }
}

test('no .env, cookie, session or capture file is tracked or about to be', (t) => {
  const files = trackedFiles();
  if (!files) return t.skip('not a git checkout');
  const risky = files.filter((f) => /(^|\/)(\.env(\..*)?|cookies.*\.json|storage-state.*\.json|.*\.har|.*\.pem|.*\.key)$/.test(f) && f !== '.env.example');
  assert.deepEqual(risky, []);
});

test('.gitignore covers the credential and capture files', () => {
  const ignore = fs.readFileSync(path.join(ROOT, '.gitignore'), 'utf8');
  for (const pattern of ['.env', '.env.*', 'cookies*.json', 'storage-state*.json', '*-capture/', '*-captures/', 'error_*.html']) {
    assert.ok(ignore.split('\n').includes(pattern), `${pattern} must be in .gitignore`);
  }
});

test('every email address in the repository is under example.test (or a role address the college publishes)', (t) => {
  const files = trackedFiles();
  if (!files) return t.skip('not a git checkout');
  const allowed = /@(example\.test|ststephens\.edu|anthropic\.com|users\.noreply\.github\.com)$/;
  const offenders = [];
  for (const file of files) {
    if (!/\.(js|json|md|yml|txt)$/.test(file) || file === 'package-lock.json') continue;
    const text = fs.readFileSync(path.join(ROOT, file), 'utf8');
    for (const match of text.matchAll(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g)) {
      if (!allowed.test(match[0])) offenders.push(`${file}: ${match[0]}`);
    }
  }
  assert.deepEqual(offenders, []);
});
