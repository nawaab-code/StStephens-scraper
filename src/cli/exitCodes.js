const { ERROR_CODES } = require('../errors');

/** Exit codes of `ststephens-scrape`. */
const EXIT = Object.freeze({
  OK: 0,
  FAILED: 1,
  USAGE: 2,
  WRONG_CREDENTIALS: 3,
  PORTAL_CHALLENGE: 4,
  PORTAL_UNREACHABLE: 5,
  PORTAL_CHANGED: 6,
  NOT_IMPLEMENTED: 7,
});

const BY_CODE = {
  [ERROR_CODES.INVALID_CREDENTIALS]: EXIT.USAGE,
  [ERROR_CODES.AUTH_FAILED]: EXIT.WRONG_CREDENTIALS,
  [ERROR_CODES.PORTAL_CHALLENGE]: EXIT.PORTAL_CHALLENGE,
  [ERROR_CODES.PORTAL_UNREACHABLE]: EXIT.PORTAL_UNREACHABLE,
  [ERROR_CODES.RATE_LIMITED]: EXIT.PORTAL_UNREACHABLE,
  [ERROR_CODES.PORTAL_CHANGED]: EXIT.PORTAL_CHANGED,
  [ERROR_CODES.READER_NOT_IMPLEMENTED]: EXIT.NOT_IMPLEMENTED,
};

/** Exit code for an error `code`; anything unrecognised is a plain failure. */
function exitCodeForErrorCode(code) {
  return BY_CODE[code] ?? EXIT.FAILED;
}

/** Exit code for a result document: the first error decides. */
function exitCodeForResult(result) {
  const first = (result.errors || [])[0];
  return first ? exitCodeForErrorCode(first.code) : EXIT.OK;
}

module.exports = { EXIT, exitCodeForErrorCode, exitCodeForResult };
