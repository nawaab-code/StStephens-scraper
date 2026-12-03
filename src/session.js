/**
 * One signed-in session on the portal.
 *
 * `createSession` takes the student's own credentials from the caller, signs
 * in, and returns a `Session` that can fetch pages on the portal's own origin.
 * The password is used for the one sign-in `POST` and is not kept: neither the
 * session nor the client holds it afterwards, and no error carries it.
 *
 * `checkLoginPage` fetches and checks the public sign-in page without any
 * credentials, as a way to notice that the portal changed.
 */
const { PortalClient } = require('./http');
const { validateCredentials } = require('./credentials');
const { parseLoginPage, hasSignInForm, EMAIL_FIELD, PASSWORD_FIELD } = require('./loginPage');
const { classifyLoginAttempt } = require('./loginResponse');
const { PortalAuthError, PortalCompatibilityError } = require('./errors');

class Session {
  #client;
  #closed = false;

  /** @param {PortalClient} client A client whose cookie jar holds a signed-in portal session. */
  constructor(client, landingPath) {
    this.#client = client;
    /** Path the sign-in ended on. Useful when recording what a signed-in page looks like. */
    this.landingPath = landingPath;
  }

  get closed() {
    return this.#closed;
  }

  /**
   * Fetches a page on the portal. `path` must stay on the portal's origin.
   * @returns {Promise<{ status: number, url: string, text: string }>}
   * @throws {PortalAuthError} the portal has signed the session out (it showed the sign-in form)
   */
  async get(path) {
    if (this.#closed) throw new Error('The session is closed.');
    const page = await this.#client.request(path);
    if (hasSignInForm(page.text)) {
      throw new PortalAuthError('The portal signed this session out.');
    }
    return { status: page.status, url: page.url, text: page.text };
  }

  /**
   * Forgets the session's cookies. The portal's sign-out address is not known,
   * so the server-side session is left to expire on its own.
   */
  close() {
    this.#closed = true;
    this.#client.close();
  }
}

/**
 * Signs in and returns a session.
 * @param {object} options
 * @param {{ email: string, password: string }} options.credentials The student's own, passed by the caller.
 * @param {object} [options.client] Options for the HTTP client (`baseUrl`, `minIntervalMs`, `timeoutMs`, `fetch`).
 * @throws {InvalidCredentialsError} credentials are missing or malformed (nothing was sent)
 * @throws {PortalAuthError} the portal rejected the email or password
 * @throws {PortalChallengeError} the form now asks for more than email and password
 * @throws {PortalCompatibilityError} the portal's pages are not what this code expects
 * @throws {PortalUnreachableError|RateLimitedError} the portal could not be reached, or is limiting requests
 */
async function createSession({ credentials, client: clientOptions } = {}) {
  const creds = validateCredentials(credentials);
  const client = new PortalClient(clientOptions);
  try {
    const landing = await client.request('/');
    const form = parseLoginPage(landing.text, landing.url);
    if (form.action.origin !== client.origin) {
      throw new PortalCompatibilityError('The sign-in form posts to another origin; refusing to send credentials there.');
    }

    const answer = await client.request(form.action.href, {
      method: 'POST',
      form: { ...form.hidden, [EMAIL_FIELD]: creds.email, [PASSWORD_FIELD]: creds.password },
    });

    const verdict = classifyLoginAttempt(answer);
    if (verdict === 'rejected') throw new PortalAuthError();
    if (verdict === 'unknown') throw new PortalCompatibilityError(`The sign-in answered HTTP ${answer.status}, which this code does not understand.`);

    const landingUrl = new URL(answer.url);
    return new Session(client, landingUrl.pathname + landingUrl.search);
  } catch (err) {
    client.close();
    throw err;
  }
}

/**
 * Fetches the public sign-in page and reports what it found. Sends no credentials.
 * @returns {Promise<{ ok: true, action: string, hiddenFields: string[], offersRemember: boolean, setsSessionCookie: boolean }>}
 */
async function checkLoginPage({ client: clientOptions } = {}) {
  const client = new PortalClient(clientOptions);
  try {
    const page = await client.request('/');
    const form = parseLoginPage(page.text, page.url);
    return {
      ok: true,
      action: form.action.pathname,
      hiddenFields: Object.keys(form.hidden),
      offersRemember: form.offersRemember,
      setsSessionCookie: client.cookieCount > 0,
    };
  } finally {
    client.close();
  }
}

module.exports = { createSession, checkLoginPage, Session };
