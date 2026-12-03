/**
 * `scrape`: one sign-in, the chosen stages, one result document.
 *
 * It never throws for a portal problem. A failure is recorded in the
 * document's `errors` (`stage` says where) and that data set is left out, so
 * one broken stage does not discard the others. Only a programming mistake
 * (an unknown stage name) throws.
 */
const { createSession } = require('./session');
const { STAGES, readers } = require('./readers');
const { ScraperError } = require('./errors');

/** Version of the result document. 0 means every schema is still a draft. */
const SCHEMA_VERSION = 0;

function describeError(stage, err) {
  if (err instanceof ScraperError) return { stage, code: err.code, message: err.message };
  // An unexpected error is reported without its message, which could carry portal text.
  return { stage, code: 'unknown', message: 'An unexpected error occurred.' };
}

/**
 * @param {object} options
 * @param {{ email: string, password: string }} options.credentials
 * @param {string[]} [options.stages] Which data sets to read. Defaults to all of them.
 * @param {object} [options.client] HTTP client options (see `createSession`).
 * @returns {Promise<object>} A document that validates against `schema/result.schema.json`.
 */
async function scrape({ credentials, stages = STAGES, client } = {}) {
  const unknown = stages.filter((stage) => !STAGES.includes(stage));
  if (unknown.length) throw new TypeError(`Unknown stage: ${unknown.join(', ')}`);

  const result = { schema_version: SCHEMA_VERSION, errors: [] };
  let session;
  try {
    session = await createSession({ credentials, client });
  } catch (err) {
    result.errors.push(describeError('login', err));
    return result;
  }
  try {
    for (const stage of stages) {
      try {
        result[stage] = await readers[stage](session);
      } catch (err) {
        result.errors.push(describeError(stage, err));
      }
    }
  } finally {
    session.close();
  }
  return result;
}

module.exports = { scrape, SCHEMA_VERSION, describeError };
