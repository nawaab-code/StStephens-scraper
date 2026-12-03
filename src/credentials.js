/**
 * Validation of the credentials a caller passes in.
 *
 * The portal signs a student in with an email address and a password. Nothing
 * here stores them: `validateCredentials` returns a small frozen object that
 * hides the password from `JSON.stringify`, `console.log` and `util.inspect`,
 * so an accidental log line cannot print it.
 */
const { InvalidCredentialsError } = require('./errors');

const MAX_EMAIL_LENGTH = 254;
const MAX_PASSWORD_LENGTH = 256;
// Deliberately loose: the portal is the judge of what a real address is. This
// only catches input that is clearly not an email, before anything is sent.
const EMAIL_SHAPE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const inspectSymbol = Symbol.for('nodejs.util.inspect.custom');

/**
 * @param {{ email?: unknown, password?: unknown }} input
 * @returns {Readonly<{ email: string, password: string }>} password is non-enumerable
 */
function validateCredentials(input) {
  if (!input || typeof input !== 'object') throw new InvalidCredentialsError('Credentials must be an object with an email and a password.');
  const { email, password } = input;
  if (typeof email !== 'string' || email.trim() === '') throw new InvalidCredentialsError('An email is required.');
  const trimmed = email.trim();
  if (trimmed.length > MAX_EMAIL_LENGTH || !EMAIL_SHAPE.test(trimmed)) throw new InvalidCredentialsError('The email does not look like an email address.');
  if (typeof password !== 'string' || password === '') throw new InvalidCredentialsError('A password is required.');
  if (password.length > MAX_PASSWORD_LENGTH) throw new InvalidCredentialsError('The password is too long.');

  const credentials = { email: trimmed };
  Object.defineProperty(credentials, 'password', { value: password, enumerable: false });
  Object.defineProperty(credentials, inspectSymbol, { value: () => '[Credentials email=<hidden> password=<hidden>]', enumerable: false });
  return Object.freeze(credentials);
}

module.exports = { validateCredentials, MAX_EMAIL_LENGTH, MAX_PASSWORD_LENGTH };
