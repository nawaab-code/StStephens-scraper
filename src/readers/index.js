/**
 * Readers for the pages behind the login: one per data set.
 *
 * Each reader takes a signed-in `Session` and returns the data set that its
 * schema in `schema/` describes. A reader exists only for a page that has been
 * recorded from the real portal; the others throw `ReaderNotImplementedError`
 * because this project does not guess at markup it has not seen.
 *
 * To build one: record the page with `tools/capture-portal-page.js`, write a
 * pure parser in `src/parse/` (HTML in, data out) with a hand-made fixture of
 * the page's shape, check it against the schema, then register it here.
 */
const { ReaderNotImplementedError } = require('../errors');
const { parseProfile } = require('../parse/profile');
const { parseSemesterList } = require('../parse/semesters');
const { parseAttendance } = require('../parse/attendance');
const { parseInternalAssessment, parseContinuousAssessment } = require('../parse/assessment');
const { PortalCompatibilityError } = require('../errors');

/** Paths of pages the signed-in home links to (see docs/portal-notes.md). */
const PATHS = Object.freeze({
  profile: '/profile_info',
  semesterDashboard: '/semester_attenadance_dashboard',
});

/** Profile and the list of semesters. */
async function readDashboard(session) {
  const profile = await session.get(PATHS.profile);
  const semesters = await session.get(PATHS.semesterDashboard);
  return {
    student: parseProfile(profile.text),
    semesters: parseSemesterList(semesters.text).map(({ number, label }) => ({ number, label })),
  };
}

/**
 * Attendance, internal assessment and continuous assessment for every semester
 * the dashboard lists. The three page addresses come from the dashboard's own
 * links, never from guesses. A semester without one of the links gets null for
 * it.
 */
async function readAcademics(session) {
  const dashboard = await session.get(PATHS.semesterDashboard);
  const semesters = [];
  for (const entry of parseSemesterList(dashboard.text)) {
    const read = async (path, parse) => {
      if (!path) return null;
      const { semester, ...data } = parse((await session.get(path)).text);
      if (semester !== entry.number) throw new PortalCompatibilityError('A semester page does not match the semester it was linked from.');
      return data;
    };
    semesters.push({
      number: entry.number,
      attendance: await read(entry.paths.attendance, parseAttendance),
      internal_assessment: await read(entry.paths.internal_assessment, parseInternalAssessment),
      continuous_assessment: await read(entry.paths.continuous_assessment, parseContinuousAssessment),
    });
  }
  return { semesters };
}

/** Stage names, in the order a scrape runs them. Each is also the key of its data in a result document. */
const STAGES = Object.freeze(['dashboard', 'academics', 'timetable', 'calendar', 'academic_history']);

const notImplemented = (stage) => async () => {
  throw new ReaderNotImplementedError(stage);
};

/** @type {Record<string, (session: import('../session').Session) => Promise<unknown>>} */
const readers = Object.freeze({
  ...Object.fromEntries(STAGES.map((stage) => [stage, notImplemented(stage)])),
  dashboard: readDashboard,
  academics: readAcademics,
});

module.exports = { STAGES, readers, PATHS };
