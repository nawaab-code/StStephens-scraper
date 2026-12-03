/**
 * Readers for the pages behind the login: one per data set.
 *
 * NONE OF THESE IS BUILT. Every page behind the sign-in is unseen (nobody has
 * signed in yet), and this project does not guess at markup it has not seen.
 * Each reader takes a signed-in `Session` and will return the data set that
 * its schema in `schema/` describes. Until a real recording of the page
 * exists, it throws `ReaderNotImplementedError`.
 *
 * To build one: record the page with `tools/capture-portal-page.js`, write a
 * pure parser (HTML in, data out) with a hand-made fixture of the page's
 * shape, check it against the schema, then replace the placeholder here.
 */
const { ReaderNotImplementedError } = require('../errors');

/** Stage names, in the order a scrape runs them. Each is also the key of its data in a result document. */
const STAGES = Object.freeze(['dashboard', 'academics', 'timetable', 'calendar', 'academic_history']);

const notImplemented = (stage) => async () => {
  throw new ReaderNotImplementedError(stage);
};

/** @type {Record<string, (session: import('../session').Session) => Promise<unknown>>} */
const readers = Object.freeze(Object.fromEntries(STAGES.map((stage) => [stage, notImplemented(stage)])));

module.exports = { STAGES, readers };
