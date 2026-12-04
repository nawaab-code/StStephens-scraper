/**
 * ststephens-scraper: read a student's own records from the St. Stephen's
 * College student portal with their own credentials.
 *
 * Status: early draft. Signing in, the profile, attendance and assessment marks
 * are built; timetable, calendar and results have no known page (see README.md). Main entry points are `createSession`
 * (one sign-in, then page fetches), `scrape` (one sign-in, chosen stages, one
 * result document) and `checkLoginPage` (no credentials).
 */
const { createSession, checkLoginPage, Session } = require('./session');
const { scrape, SCHEMA_VERSION } = require('./scrape');
const { STAGES, readers } = require('./readers');
const { validateCredentials } = require('./credentials');
const { parseLoginPage, hasSignInForm } = require('./loginPage');
const { PORTAL_ORIGIN } = require('./http');
const errors = require('./errors');

module.exports = {
  // Main API
  createSession,
  scrape,
  checkLoginPage,
  Session,
  STAGES,
  SCHEMA_VERSION,
  PORTAL_ORIGIN,
  validateCredentials,
  // Readers (timetable, calendar and academic_history are placeholders: no page found yet)
  readers,
  // Pure parsers
  parseLoginPage,
  hasSignInForm,
  // Errors
  ...errors,
};
