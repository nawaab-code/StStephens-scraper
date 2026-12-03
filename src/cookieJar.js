/**
 * A minimal in-memory cookie jar for one portal host.
 *
 * It keeps `name=value` pairs from `Set-Cookie` headers and sends them all
 * back, which is all a single-host session needs. It honours deletion
 * (`Max-Age` at or below zero, or an `Expires` in the past) and nothing else:
 * no domain or path matching, because the client only ever talks to one
 * origin. The `Secure` flag is ignored so tests can run over plain HTTP on
 * localhost; the client itself only sends cookies to its own origin.
 *
 * Nothing is written to disk and `toString`/`inspect` never show a value.
 */
class CookieJar {
  #cookies = new Map();

  /** Applies one `Set-Cookie` header value. */
  set(setCookie, now = Date.now()) {
    const [pair, ...attributes] = String(setCookie).split(';');
    const eq = pair.indexOf('=');
    if (eq <= 0) return;
    const name = pair.slice(0, eq).trim();
    const value = pair.slice(eq + 1).trim();
    let expired = false;
    for (const raw of attributes) {
      const [key, ...rest] = raw.split('=');
      const attr = key.trim().toLowerCase();
      const attrValue = rest.join('=').trim();
      if (attr === 'max-age') {
        const seconds = Number.parseInt(attrValue, 10);
        if (Number.isFinite(seconds) && seconds <= 0) expired = true;
      } else if (attr === 'expires') {
        const when = Date.parse(attrValue);
        if (Number.isFinite(when) && when <= now) expired = true;
      }
    }
    if (expired || value === '') this.#cookies.delete(name);
    else this.#cookies.set(name, value);
  }

  /** Applies every `Set-Cookie` header of a fetch `Headers` object. */
  setFromHeaders(headers, now = Date.now()) {
    const list = typeof headers.getSetCookie === 'function' ? headers.getSetCookie() : [];
    for (const header of list) this.set(header, now);
  }

  /** The value for a `Cookie` request header, or null when the jar is empty. */
  header() {
    if (this.#cookies.size === 0) return null;
    return [...this.#cookies].map(([name, value]) => `${name}=${value}`).join('; ');
  }

  get size() {
    return this.#cookies.size;
  }

  names() {
    return [...this.#cookies.keys()];
  }

  clear() {
    this.#cookies.clear();
  }

  toString() {
    return `[CookieJar ${this.#cookies.size} cookie(s)]`;
  }

  toJSON() {
    return { cookies: this.#cookies.size };
  }

  [Symbol.for('nodejs.util.inspect.custom')]() {
    return this.toString();
  }
}

module.exports = { CookieJar };
