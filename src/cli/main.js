/**
 * `ststephens-scrape`: the command line.
 *
 *   ststephens-scrape check              fetch the public sign-in page and check its shape (no credentials)
 *   ststephens-scrape login              sign in and out again, to test credentials
 *   ststephens-scrape scrape [--stage]   sign in and read data sets (readers are not built yet)
 *
 * Credentials come from stdin (JSON) or a terminal prompt, never from
 * arguments. Results are JSON on stdout; diagnostics go to stderr.
 */
const { version } = require('../../package.json');
const { STAGES } = require('../readers');
const { ScraperError } = require('../errors');
const { EXIT, exitCodeForErrorCode, exitCodeForResult } = require('./exitCodes');
const { readCredentials } = require('./input');

const HELP = `ststephens-scrape ${version}

Reads your own records from the St. Stephen's College student portal.
Early draft: only signing in is built.

Usage:
  ststephens-scrape check
  ststephens-scrape login
  ststephens-scrape scrape [--stage <name>[,<name>...]] [--pretty]

Commands:
  check    Fetch the public sign-in page and check it still looks as expected.
           Sends no credentials.
  login    Sign in with your own email and password, then forget the session.
  scrape   Sign in and read data sets (${STAGES.join(', ')}).
           The readers are placeholders until the pages behind the login have
           been recorded, so this currently reports "reader_not_implemented".

Credentials:
  Piped on stdin as one JSON object: {"email": "...", "password": "..."}
  or, in a terminal, asked for (the password is not shown).
  They are never taken from arguments or the environment.

Exit codes:
  0 ok   1 failed   2 usage or bad credentials input   3 wrong email or password
  4 sign-in asks for more than email and password   5 portal unreachable or limiting requests
  6 portal changed   7 reader not implemented
`;

function parseArgs(argv) {
  const out = { command: null, stages: null, pretty: false, help: false, version: false };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--help' || arg === '-h') out.help = true;
    else if (arg === '--version' || arg === '-v') out.version = true;
    else if (arg === '--pretty') out.pretty = true;
    else if (arg === '--stage') {
      i += 1;
      if (i >= argv.length) return { error: '--stage needs a value' };
      out.stages = (out.stages || []).concat(argv[i].split(',').map((s) => s.trim()).filter(Boolean));
    } else if (arg.startsWith('--stage=')) {
      out.stages = (out.stages || []).concat(arg.slice(8).split(',').map((s) => s.trim()).filter(Boolean));
    } else if (arg.startsWith('-')) return { error: `unknown option ${arg}` };
    else if (out.command === null) out.command = arg;
    else return { error: `unexpected argument ${arg}` };
  }
  return out;
}

/**
 * @param {string[]} argv
 * @param {object} [env] Streams and the library functions, injectable for tests.
 * @returns {Promise<number>} the exit code
 */
async function main(argv, env = {}) {
  const stdout = env.stdout || process.stdout;
  const stderr = env.stderr || process.stderr;
  const lib = env.lib || require('../index');
  const json = (value, pretty) => stdout.write(`${JSON.stringify(value, null, pretty ? 2 : 0)}\n`);

  const args = parseArgs(argv);
  if (args.error) {
    stderr.write(`ststephens-scrape: ${args.error}\n\n${HELP}`);
    return EXIT.USAGE;
  }
  if (args.version) {
    stdout.write(`${version}\n`);
    return EXIT.OK;
  }
  if (args.help || args.command === null) {
    (args.help ? stdout : stderr).write(HELP);
    return args.help ? EXIT.OK : EXIT.USAGE;
  }
  if (!['check', 'login', 'scrape'].includes(args.command)) {
    stderr.write(`ststephens-scrape: unknown command ${args.command}\n\n${HELP}`);
    return EXIT.USAGE;
  }
  if (args.stages) {
    const bad = args.stages.filter((s) => !STAGES.includes(s));
    if (bad.length) {
      stderr.write(`ststephens-scrape: unknown stage ${bad.join(', ')} (known: ${STAGES.join(', ')})\n`);
      return EXIT.USAGE;
    }
  }

  try {
    if (args.command === 'check') {
      json(await lib.checkLoginPage({ client: env.client }), args.pretty);
      return EXIT.OK;
    }

    const credentials = await readCredentials({ stdin: env.stdin, stderr });
    if (args.command === 'login') {
      const session = await lib.createSession({ credentials, client: env.client });
      session.close();
      json({ ok: true }, args.pretty);
      return EXIT.OK;
    }

    const result = await lib.scrape({ credentials, stages: args.stages || STAGES, client: env.client });
    json(result, args.pretty);
    return exitCodeForResult(result);
  } catch (err) {
    if (err instanceof ScraperError) {
      stderr.write(`ststephens-scrape: ${err.code}: ${err.message}\n`);
      return exitCodeForErrorCode(err.code);
    }
    // Unknown errors: say only that something broke, since a message could carry portal text.
    stderr.write('ststephens-scrape: an unexpected error occurred.\n');
    return EXIT.FAILED;
  }
}

module.exports = { main, parseArgs, HELP };
