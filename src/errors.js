/**
 * Errors thrown by the scraper.
 *
 * Every class carries a stable string `code`, so callers can branch on
 * `err.code` without parsing messages or relying on `instanceof` across
 * package copies. Messages are short, neutral descriptions for logs. They
 * never contain a password, a cookie or text copied from the portal; any text
 * shown to a person is the caller's to write.
 *
 * Besides `code`, errors expose two booleans for retry decisions: `retryable`
 * (trying again later may work) and `rateLimited` (the portal looks like it is
 * turning this connection away, so back off).
 */

/** Stable error codes. */
const ERROR_CODES = Object.freeze({
  INVALID_CREDENTIALS: 'invalid_credentials',
  AUTH_FAILED: 'auth_failed',
  PORTAL_CHANGED: 'portal_changed',
  PORTAL_UNREACHABLE: 'portal_unreachable',
  PORTAL_CHALLENGE: 'portal_challenge',
  RATE_LIMITED: 'rate_limited',
  READER_NOT_IMPLEMENTED: 'reader_not_implemented',
});

class ScraperError extends Error {
  constructor(message, code, { retryable = false, rateLimited = false } = {}) {
    super(message);
    this.name = new.target.name;
    this.code = code;
    this.retryable = retryable;
    this.rateLimited = rateLimited;
  }
}

/** The caller's credentials are not usable (missing or malformed). Nothing was sent to the portal. */
class InvalidCredentialsError extends ScraperError {
  constructor(message) {
    super(message, ERROR_CODES.INVALID_CREDENTIALS);
  }
}

/** The portal rejected the email or password. Retrying with the same details will not help. */
class PortalAuthError extends ScraperError {
  constructor(message = 'The portal rejected the email or password.') {
    super(message, ERROR_CODES.AUTH_FAILED);
  }
}

/** The portal returned a page shape the code does not recognise, so its layout has probably changed. */
class PortalCompatibilityError extends ScraperError {
  constructor(message) {
    super(message, ERROR_CODES.PORTAL_CHANGED);
  }
}

/**
 * The sign-in now asks for something this library cannot supply on its own
 * (a captcha, a one-time code or any extra visible field). Nothing is wrong
 * with the credentials.
 */
class PortalChallengeError extends ScraperError {
  constructor(message = 'The sign-in form asks for more than an email and a password.') {
    super(message, ERROR_CODES.PORTAL_CHALLENGE);
  }
}

const PORTAL_UNREACHABLE_MESSAGE = 'The portal could not be reached.';

// Connection-level failures: Node socket errors carry a `code`, and undici
// wraps them as `fetch failed` with the socket error as `cause`.
const UNREACHABLE_SOCKET_CODES = new Set([
  'ECONNREFUSED',
  'ECONNRESET',
  'ETIMEDOUT',
  'EHOSTUNREACH',
  'ENETUNREACH',
  'ENOTFOUND',
  'EAI_AGAIN',
  'UND_ERR_CONNECT_TIMEOUT',
  'UND_ERR_SOCKET',
]);

/**
 * The portal could not be reached at all. `rateLimited` is set on purpose: a
 * refused connection is often a firewall turning this address away, so
 * callers should back off instead of retrying straight away. The original
 * error is kept as `cause`.
 */
class PortalUnreachableError extends ScraperError {
  constructor(cause) {
    super(PORTAL_UNREACHABLE_MESSAGE, ERROR_CODES.PORTAL_UNREACHABLE, { retryable: true, rateLimited: true });
    this.cause = cause;
  }
}

/** The portal answered with a rate-limit status. */
class RateLimitedError extends ScraperError {
  constructor(message = 'The portal is limiting the request rate.') {
    super(message, ERROR_CODES.RATE_LIMITED, { retryable: true, rateLimited: true });
  }
}

/** A reader for this data set has not been written yet (the page behind the login has never been seen). */
class ReaderNotImplementedError extends ScraperError {
  constructor(stage) {
    super(`The "${stage}" reader is not implemented: it needs a signed-in recording of that page.`, ERROR_CODES.READER_NOT_IMPLEMENTED);
    this.stage = stage;
  }
}

function causeChain(err) {
  const out = [];
  for (let e = err, i = 0; e && i < 5; e = e.cause, i += 1) out.push(e);
  return out;
}

/** Returns a PortalUnreachableError for a connection-level failure, otherwise the error unchanged. */
function asPortalError(err) {
  if (err instanceof ScraperError) return err;
  const unreachable = causeChain(err).some((e) => UNREACHABLE_SOCKET_CODES.has(e.code));
  const timedOut = err && (err.name === 'TimeoutError' || err.name === 'AbortError');
  return unreachable || timedOut ? new PortalUnreachableError(err) : err;
}

module.exports = {
  ERROR_CODES,
  ScraperError,
  InvalidCredentialsError,
  PortalAuthError,
  PortalCompatibilityError,
  PortalChallengeError,
  PortalUnreachableError,
  RateLimitedError,
  ReaderNotImplementedError,
  PORTAL_UNREACHABLE_MESSAGE,
  asPortalError,
};
