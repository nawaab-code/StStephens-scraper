/**
 * Decides what the portal's answer to a sign-in `POST` means.
 *
 * ASSUMED, NOT VERIFIED. Nobody has signed in to this portal while this was
 * written (see docs/portal-notes.md, "What is not known"), so the rule is the
 * safest one that does not depend on knowing the pages behind the login:
 *
 * - If the page the client ends up on (after following redirects) still holds
 *   the sign-in form, the sign-in was rejected. This covers both a failed
 *   sign-in that re-renders the form and one that redirects back to it.
 * - If it ends on an ordinary page with no sign-in form, the sign-in is taken
 *   to have worked.
 * - Anything else (an unexpected status) is "unknown", and the caller fails
 *   closed instead of pretending to be signed in.
 *
 * The first real sign-in may show that a failure looks different (for example
 * an error page without the form). Fix it here, with a test, and update the
 * notes.
 */
const { hasSignInForm } = require('./loginPage');

/** @returns {'accepted'|'rejected'|'unknown'} */
function classifyLoginAttempt({ status, text }) {
  if (status === 401) return 'rejected';
  if (status !== 200) return 'unknown';
  return hasSignInForm(text) ? 'rejected' : 'accepted';
}

module.exports = { classifyLoginAttempt };
