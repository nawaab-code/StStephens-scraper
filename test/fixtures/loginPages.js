/**
 * Made-up pages, written by hand from the SHAPE of the public sign-in page
 * (see docs/portal-notes.md). Nothing here was copied from a signed-in page,
 * and every address is under example.test.
 */

const FAKE_EMAIL = 'student@example.test';
const FAKE_PASSWORD = 'fake-password-for-tests';

const REGISTRATION_FORM = `
  <div class="col-md-8 hide">
    <form class="form" name="register" id="register" method="post" action="/registerusertt">
      <input type="text" name="first_name"><input type="email" name="email">
      <input type="password" name="password"><input type="password" name="confirm_password">
      <button type="submit">Register</button>
    </form>
  </div>`;

function loginPage({ action = '/signin', extraFields = '', method = 'post', error = '', registration = true } = {}) {
  return `<!DOCTYPE html>
<html><head><title>Home | Example Portal</title>
<script>var BASE_URL = 'http://127.0.0.1/';</script>
<script async src="https://www.googletagmanager.com/gtag/js?id=G-EXAMPLE"></script>
</head><body>
<h1>Welcome</h1>
<!-- old form, must be ignored:
<form method="post" action="/old-signin"><input type="email" name="email"><input type="password" name="password"></form>
-->
${registration ? REGISTRATION_FORM : ''}
<h3>Already Registered?</h3>
<form class="form" method="${method}" name="login" id="login" action="${action}">
  <div class="text-center text-danger">${error}</div>
  <input type="email" class="form-control" name="email" value="">
  <input type="password" class="form-control" name="password" value="">
  ${extraFields}
  <input type="checkbox" name="remember">
  <a href="/forgot_pwd">Forgot Password?</a>
  <button type="submit" class="btn btn-success">Sign In</button>
</form>
</body></html>`;
}

/** A page with no sign-in form at all (stands in for a layout change). */
const changedPage = '<!DOCTYPE html><html><body><h1>Down for maintenance</h1><p>No form here.</p></body></html>';

/** A made-up page for after sign-in. Its shape is a placeholder, not the real portal's. */
const placeholderSignedInPage = '<!DOCTYPE html><html><body><h1>Signed-in placeholder</h1><a href="/page-a">A</a> <a href="https://other.invalid/x">off</a></body></html>';

module.exports = { FAKE_EMAIL, FAKE_PASSWORD, loginPage, changedPage, placeholderSignedInPage };
