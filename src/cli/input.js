/**
 * Where the command line gets credentials: stdin or an interactive prompt.
 * Never argv, never the environment, never a file.
 *
 * - Piped stdin: one JSON object, `{"email": "...", "password": "..."}`.
 * - A terminal: it asks for the email and then the password (not echoed).
 */
const readline = require('node:readline');
const { InvalidCredentialsError } = require('../errors');

/** Reads all of a stream as text. */
async function readAll(stream) {
  const chunks = [];
  for await (const chunk of stream) chunks.push(chunk);
  return Buffer.concat(chunks.map((c) => Buffer.from(c))).toString('utf8');
}

/** Parses the JSON a caller piped in. The error never echoes the input. */
function parseCredentialsJson(text) {
  let value;
  try {
    value = JSON.parse(text);
  } catch {
    throw new InvalidCredentialsError('stdin must be one JSON object: {"email": "...", "password": "..."}.');
  }
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new InvalidCredentialsError('stdin must be one JSON object: {"email": "...", "password": "..."}.');
  }
  return { email: value.email, password: value.password };
}

/** Asks one question on stderr; `secret` hides what is typed. */
function ask(question, { secret = false, input = process.stdin, output = process.stderr } = {}) {
  return new Promise((resolve) => {
    const rl = readline.createInterface({ input, output, terminal: true });
    if (secret) {
      rl._writeToOutput = (text) => { if (text.includes(question)) output.write(text); };
    }
    rl.question(question, (answer) => {
      if (secret) output.write('\n');
      rl.close();
      resolve(answer.trim());
    });
  });
}

/** Credentials from piped stdin, or from the terminal when stdin is one. */
async function readCredentials({ stdin = process.stdin, stderr = process.stderr } = {}) {
  if (stdin.isTTY) {
    const email = await ask('Email: ', { input: stdin, output: stderr });
    const password = await ask('Password: ', { secret: true, input: stdin, output: stderr });
    return { email, password };
  }
  return parseCredentialsJson(await readAll(stdin));
}

module.exports = { readCredentials, parseCredentialsJson, readAll };
