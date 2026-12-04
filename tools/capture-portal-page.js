#!/usr/bin/env node
/**
 * Records what the portal looks like once you are signed in, so a reader can be
 * written from the page's real shape.
 *
 *   node tools/capture-portal-page.js [--out <dir>] [--path </some/page>]...
 *
 * It signs in with your own credentials (stdin JSON or a prompt, like the
 * command line tool), saves the page the sign-in lands on plus every `--path`
 * you name, and lists the same-origin links found on the landing page so you
 * can see where the portal's pages live.
 *
 * THE OUTPUT CONTAINS YOUR OWN REAL DATA. It is written outside this
 * repository (the default is ~/ststephens-captures), with owner-only
 * permissions, and this tool refuses an output directory inside the
 * repository. Never commit, paste or upload what it saves. Build test
 * fixtures by hand from the page's shape instead.
 */
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createSession } = require('../src/session');
const { readCredentials } = require('../src/cli/input');
const { ScraperError } = require('../src/errors');
const { stripNonContent } = require('../src/html');

const REPO_ROOT = path.resolve(__dirname, '..');

// Pages this tool never opens, even when asked: they end the session, change the
// account, or lead to a payment. Merely reading the others is what a click does.
const AVOID = /logout|changepassword|password|bill|pay|booking|departure|visitor|download/i;

function isInside(parent, child) {
  const rel = path.relative(parent, child);
  return rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel));
}

function parseArgs(argv) {
  const out = { dir: path.join(os.homedir(), 'ststephens-captures'), paths: [] };
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === '--out') out.dir = path.resolve(argv[(i += 1)] || '');
    else if (argv[i] === '--path') out.paths.push(argv[(i += 1)] || '');
    else throw new Error(`unknown argument ${argv[i]}`);
  }
  return out;
}

function fileNameFor(pathname) {
  const slug = pathname.replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_+|_+$/g, '') || 'root';
  return `${slug.slice(0, 80)}.html`;
}

/** Same-origin hrefs on a page, paths only (no link text, which can hold a name). */
function sameOriginLinks(html, pageUrl) {
  const origin = new URL(pageUrl).origin;
  const found = new Set();
  for (const match of stripNonContent(html).matchAll(/\bhref\s*=\s*["']([^"'#]+)["']/gi)) {
    try {
      const url = new URL(match[1], pageUrl);
      if (url.origin === origin) found.add(url.pathname + url.search);
    } catch { /* not a URL */ }
  }
  return [...found].sort();
}

async function main(argv) {
  const { dir, paths } = parseArgs(argv);
  if (isInside(REPO_ROOT, dir)) {
    process.stderr.write('capture: refusing to write inside the repository. Pick a directory outside it with --out.\n');
    return 2;
  }
  process.stderr.write('capture: the saved pages contain your own real data. Keep them out of the repository and out of chat.\n');

  const credentials = await readCredentials();
  const session = await createSession({ credentials });
  try {
    fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
    const targets = [session.landingPath, ...paths];
    let links = [];
    for (const target of targets) {
      if (target !== session.landingPath && AVOID.test(target)) {
        process.stdout.write(`skipped ${target}: signs out, changes the account or takes a payment\n`);
        continue;
      }
      let page;
      try {
        page = await session.get(target);
      } catch (err) {
        // One bad page should not lose the others.
        process.stdout.write(`failed ${target}: ${err instanceof ScraperError ? err.code : 'error'}\n`);
        continue;
      }
      const name = fileNameFor(new URL(page.url).pathname);
      fs.writeFileSync(path.join(dir, name), page.text, { mode: 0o600 });
      process.stdout.write(`saved ${name} (HTTP ${page.status}, ${page.text.length} characters) from ${new URL(page.url).pathname}\n`);
      if (target === session.landingPath) links = sameOriginLinks(page.text, page.url);
    }
    fs.writeFileSync(path.join(dir, 'links.txt'), `${links.join('\n')}\n`, { mode: 0o600 });
    process.stdout.write(`saved links.txt (${links.length} same-origin links on the landing page)\nfolder: ${dir}\n`);
    return 0;
  } finally {
    session.close();
  }
}

main(process.argv.slice(2)).then(
  (code) => { process.exitCode = code; },
  (err) => {
    process.stderr.write(`capture: ${err instanceof ScraperError ? `${err.code}: ${err.message}` : 'failed.'}\n`);
    process.exitCode = 1;
  },
);
