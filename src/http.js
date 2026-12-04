/**
 * The HTTP client used to talk to the portal.
 *
 * It does only what a browser would do for a plain page load, and no more:
 *
 * - keeps cookies in memory (`CookieJar`) and sends them only to the portal's
 *   own origin;
 * - follows redirects itself, and refuses any redirect to another origin, so
 *   a credential or cookie can never be sent anywhere else;
 * - spaces requests out (`minIntervalMs`) so a run never looks like a flood;
 * - never logs, and never puts a cookie or form value in an error message.
 *
 * The public sign-in page does not look at the user agent (see
 * docs/portal-notes.md), so the client says honestly what it is.
 */
const { CookieJar } = require('./cookieJar');
const {
  PortalCompatibilityError,
  PortalUnreachableError,
  RateLimitedError,
  asPortalError,
} = require('./errors');
const { version } = require('../package.json');

const PORTAL_ORIGIN = 'https://apf.ststephens.edu';
const DEFAULT_USER_AGENT = `ststephens-scraper/${version} (+https://github.com/nawaab-code/StStephens-scraper)`;
const DEFAULT_MIN_INTERVAL_MS = 750;
const DEFAULT_TIMEOUT_MS = 30_000;
const DEFAULT_MAX_REDIRECTS = 5;
const MAX_BODY_CHARS = 5_000_000;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

class PortalClient {
  #origin;
  #jar = new CookieJar();
  #lastRequestAt = 0;
  #options;

  /**
   * @param {object} [options]
   * @param {string} [options.baseUrl] Origin of the portal. Tests point this at a local server; callers should not.
   * @param {number} [options.minIntervalMs] Minimum gap between requests.
   * @param {number} [options.timeoutMs] Per-request timeout.
   * @param {number} [options.maxRedirects]
   * @param {string} [options.userAgent]
   * @param {typeof fetch} [options.fetch] Injectable for tests.
   */
  constructor(options = {}) {
    const base = new URL(options.baseUrl || PORTAL_ORIGIN);
    if (base.protocol !== 'https:' && !isLoopback(base.hostname)) {
      throw new TypeError('The portal must be reached over https.');
    }
    this.#origin = base.origin;
    this.#options = {
      minIntervalMs: options.minIntervalMs ?? DEFAULT_MIN_INTERVAL_MS,
      timeoutMs: options.timeoutMs ?? DEFAULT_TIMEOUT_MS,
      maxRedirects: options.maxRedirects ?? DEFAULT_MAX_REDIRECTS,
      userAgent: options.userAgent || DEFAULT_USER_AGENT,
      fetch: options.fetch || globalThis.fetch,
    };
  }

  get origin() {
    return this.#origin;
  }

  get cookieCount() {
    return this.#jar.size;
  }

  /** Absolute URL for a path on the portal. Throws for anything that would leave the portal's origin. */
  resolve(pathOrUrl, from = this.#origin) {
    const url = new URL(pathOrUrl, from);
    if (url.origin !== this.#origin) throw new TypeError('Refusing to leave the portal origin.');
    return url;
  }

  /**
   * Requests a page and follows same-origin redirects.
   * @param {string} pathOrUrl
   * @param {{ method?: 'GET'|'POST', form?: Record<string,string> }} [init]
   * @returns {Promise<{ status: number, url: string, text: string, redirects: string[] }>}
   *   `url` is the final URL; `redirects` lists the path of every redirect target followed.
   */
  async request(pathOrUrl, init = {}) {
    let method = init.method || 'GET';
    let body = init.form ? new URLSearchParams(init.form).toString() : null;
    let url = this.resolve(pathOrUrl);
    const redirects = [];

    for (let hop = 0; ; hop += 1) {
      const res = await this.#send(url, method, body);
      const location = res.headers.get('location');
      if (res.status >= 300 && res.status < 400 && location) {
        if (hop >= this.#options.maxRedirects) throw new PortalCompatibilityError('The portal redirected too many times.');
        let next;
        try {
          next = this.resolve(location, url);
        } catch {
          throw new PortalCompatibilityError('The portal redirected to another origin; refusing to follow.');
        }
        redirects.push(next.pathname + next.search);
        if (res.status === 301 || res.status === 302 || res.status === 303) {
          method = 'GET';
          body = null;
        }
        url = next;
        continue;
      }
      return { status: res.status, url: url.href, text: await readBody(res), redirects };
    }
  }

  /** Forgets every cookie. Call when finished. */
  close() {
    this.#jar.clear();
  }

  async #send(url, method, body) {
    const wait = this.#lastRequestAt + this.#options.minIntervalMs - Date.now();
    if (wait > 0) await sleep(wait);
    this.#lastRequestAt = Date.now();

    const headers = {
      'user-agent': this.#options.userAgent,
      accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.5',
      'accept-language': 'en',
    };
    const cookie = this.#jar.header();
    if (cookie) headers.cookie = cookie;
    if (body !== null) headers['content-type'] = 'application/x-www-form-urlencoded';

    let res;
    try {
      res = await this.#options.fetch(url, {
        method,
        headers,
        body,
        redirect: 'manual',
        signal: AbortSignal.timeout(this.#options.timeoutMs),
      });
    } catch (err) {
      throw asPortalError(err);
    }
    this.#jar.setFromHeaders(res.headers);

    if (res.status === 429) throw new RateLimitedError();
    if (res.status === 502 || res.status === 503 || res.status === 504) {
      throw new PortalUnreachableError(new Error(`HTTP ${res.status}`));
    }
    if (res.status >= 500) throw new PortalCompatibilityError(`The portal answered HTTP ${res.status}.`);
    return res;
  }
}

async function readBody(res) {
  const text = await res.text();
  if (text.length > MAX_BODY_CHARS) throw new PortalCompatibilityError('The portal returned an unexpectedly large page.');
  return text;
}

function isLoopback(hostname) {
  return hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '[::1]';
}

module.exports = {
  PortalClient,
  PORTAL_ORIGIN,
  DEFAULT_USER_AGENT,
  DEFAULT_MIN_INTERVAL_MS,
};
