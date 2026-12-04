/**
 * Reads the public sign-in page (see docs/portal-notes.md for what it looks
 * like and how this was observed).
 *
 * `parseLoginPage` finds the sign-in form and says what has to be posted. It
 * is deliberately strict about surprises: if the form has grown a field this
 * code does not know (a captcha, a one-time code, anything visible), it throws
 * `PortalChallengeError` instead of posting a form it does not understand.
 */
const { extractForms } = require('./html');
const { PortalChallengeError, PortalCompatibilityError } = require('./errors');

/** Field names the sign-in form is known to have. */
const EMAIL_FIELD = 'email';
const PASSWORD_FIELD = 'password';
const REMEMBER_FIELD = 'remember';
const KNOWN_VISIBLE = new Set([EMAIL_FIELD, PASSWORD_FIELD, REMEMBER_FIELD]);
const NON_VISIBLE_TYPES = new Set(['hidden', 'submit', 'button', 'image', 'reset']);

const isPasswordField = (f) => f.type === 'password';

/** A form is the sign-in form if it has an `email` field and exactly one password field. (The page also holds a hidden registration form with two.) */
function isSignInForm(form) {
  const passwords = form.fields.filter(isPasswordField);
  return passwords.length === 1 && passwords[0].name === PASSWORD_FIELD && form.fields.some((f) => f.name === EMAIL_FIELD);
}

/** True when the page contains the sign-in form. A signed-in page does not; a rejected sign-in re-renders it. */
function hasSignInForm(html) {
  return extractForms(html).some(isSignInForm);
}

/**
 * @param {string} html The page's HTML.
 * @param {string} pageUrl Where it was fetched from; resolves a relative form action.
 * @returns {{ action: URL, method: 'POST', hidden: Record<string,string>, offersRemember: boolean }}
 * @throws {PortalCompatibilityError} no usable sign-in form was found
 * @throws {PortalChallengeError} the form asks for more than an email and a password
 */
function parseLoginPage(html, pageUrl) {
  const candidates = extractForms(html).filter(isSignInForm);
  if (candidates.length === 0) throw new PortalCompatibilityError('The page has no email and password sign-in form.');
  // Prefer the form the portal names `login`, then one that posts to /signin.
  const form = candidates.find((f) => f.attrs.id === 'login' || f.attrs.name === 'login')
    || candidates.find((f) => /\/signin\/?$/i.test(f.attrs.action || ''))
    || candidates[0];

  const method = (form.attrs.method || 'get').toUpperCase();
  if (method !== 'POST') throw new PortalCompatibilityError('The sign-in form does not post.');

  let action;
  try {
    action = new URL(form.attrs.action || pageUrl, pageUrl);
  } catch {
    throw new PortalCompatibilityError('The sign-in form has an unreadable action.');
  }

  const hidden = {};
  const surprises = [];
  for (const field of form.fields) {
    if (field.type === 'hidden') hidden[field.name] = field.value;
    else if (!NON_VISIBLE_TYPES.has(field.type) && !KNOWN_VISIBLE.has(field.name)) surprises.push(field.name);
  }
  if (surprises.length) {
    // Field names are page structure, not personal data, so they are safe to report.
    throw new PortalChallengeError(`The sign-in form has extra fields: ${surprises.join(', ')}.`);
  }

  return {
    action,
    method: 'POST',
    hidden,
    offersRemember: form.fields.some((f) => f.name === REMEMBER_FIELD),
  };
}

module.exports = { parseLoginPage, hasSignInForm, EMAIL_FIELD, PASSWORD_FIELD };
