const { test } = require('node:test');
const assert = require('node:assert/strict');
const { parseLoginPage, hasSignInForm } = require('../src/loginPage');
const { PortalChallengeError, PortalCompatibilityError } = require('../src/errors');
const { loginPage, changedPage, placeholderSignedInPage } = require('./fixtures/loginPages');

const URL_ = 'https://portal.example.test/';

test('finds the sign-in form, not the hidden registration form or the commented-out one', () => {
  const form = parseLoginPage(loginPage(), URL_);
  assert.equal(form.action.href, 'https://portal.example.test/signin');
  assert.equal(form.method, 'POST');
  assert.deepEqual(form.hidden, {});
  assert.equal(form.offersRemember, true);
});

test('works when there is no registration form', () => {
  assert.equal(parseLoginPage(loginPage({ registration: false }), URL_).action.pathname, '/signin');
});

test('hidden inputs (such as a CSRF token) are carried over', () => {
  const form = parseLoginPage(loginPage({ extraFields: '<input type="hidden" name="csrf" value="abc">' }), URL_);
  assert.deepEqual(form.hidden, { csrf: 'abc' });
});

test('a relative action resolves against the page', () => {
  assert.equal(parseLoginPage(loginPage({ action: 'signin' }), 'https://portal.example.test/a/b').action.href, 'https://portal.example.test/a/signin');
});

test('an extra visible field is a challenge, and is named', () => {
  assert.throws(
    () => parseLoginPage(loginPage({ extraFields: '<input type="text" name="captcha_code">' }), URL_),
    (err) => err instanceof PortalChallengeError && err.code === 'portal_challenge' && err.message.includes('captcha_code'),
  );
});

test('a page without the form is a compatibility error', () => {
  assert.throws(() => parseLoginPage(changedPage, URL_), PortalCompatibilityError);
});

test('a form that does not post is refused', () => {
  assert.throws(() => parseLoginPage(loginPage({ method: 'get' }), URL_), PortalCompatibilityError);
});

test('hasSignInForm tells the sign-in page from a signed-in one', () => {
  assert.equal(hasSignInForm(loginPage()), true);
  assert.equal(hasSignInForm(placeholderSignedInPage), false);
  assert.equal(hasSignInForm(changedPage), false);
});
