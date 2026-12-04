const { test, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const { parseAttendance } = require('../src/parse/attendance');
const { parseInternalAssessment, parseContinuousAssessment } = require('../src/parse/assessment');
const { romanToInt, numberOrNull, semesterFromHeading } = require('../src/parse/table');
const { PortalCompatibilityError } = require('../src/errors');
const { scrape } = require('../src');
const { startFakePortal } = require('./helpers/fakePortal');
const { FAKE_EMAIL, FAKE_PASSWORD } = require('./fixtures/loginPages');
const { attendancePage, internalAssessmentPage, continuousAssessmentPage } = require('./fixtures/signedInPages');
const { validate } = require('./helpers/schemas');

test('roman numerals, numbers and headings', () => {
  assert.deepEqual(['I', 'IV', 'VIII', 'XII', 'IX', 'x'].map(romanToInt), [1, 4, 8, 12, 9, 10]);
  assert.equal(romanToInt('Q'), null);
  assert.deepEqual(['12', '7.50', '', 'n/a', ' 3 ', '85.5 %'].map(numberOrNull), [12, 7.5, null, null, 3, 85.5]);
  assert.equal(semesterFromHeading('<h3>Semester IV Attendance</h3>'), 4);
  assert.equal(semesterFromHeading('<h3>Semester 3 Attendance</h3>'), 3);
  assert.throws(() => semesterFromHeading('<h3>Nothing</h3>'), PortalCompatibilityError);
});

test('attendance: rows group by paper, blanks are null, and late-joining columns show up when present', () => {
  const a = parseAttendance(attendancePage({ late: true }));
  assert.equal(a.semester, 1);
  assert.deepEqual(a.papers.map((p) => [p.paper_name, p.months.length]), [['Example Paper A', 2], ['Example Paper B', 1]]);
  const june = a.papers[0].months[0];
  assert.deepEqual([june.academic_year, june.month], ['2030-2031', 'June']);
  assert.deepEqual(june.lectures, { held: 10, attended: 9, percentage: 90 });
  assert.deepEqual(june.practicals, { held: null, attended: null, percentage: null });
  assert.deepEqual(june.late_joining, { lectures: 1, tutorials: 0, practicals: 0 });
  assert.equal(a.papers[1].months[0].tutorials.percentage, null);
});

test('attendance: without late-joining columns that group is null', () => {
  const a = parseAttendance(attendancePage({ title: 'Semester II Attendance' }));
  assert.equal(a.semester, 2);
  assert.equal(a.papers[0].months[0].late_joining, null);
  assert.equal(a.totals.late_joining, null);
});

test('attendance: total row and the two exemption summaries', () => {
  const a = parseAttendance(attendancePage({ totals: [30, 27, '90.00', 10, 9, '90.00', 2, 2, '100.00'] }));
  assert.deepEqual(a.totals.lectures, { held: 30, attended: 27, percentage: 90 });
  assert.deepEqual(a.pre_exemption, { held: 30, attended: 27, percentage: 90 });
  assert.deepEqual(a.post_exemption, { held: 30, attended: 28, percentage: 93.33 });
});

test('attendance: a new semester with only a total row is empty, not an error, and a blank percentage is null', () => {
  const a = parseAttendance(attendancePage({ title: 'Semester IV Attendance', rows: [], totals: [0, 0, '', 0, 0, '', 0, 0, ''], pre: [0, 0, ''], post: [0, 0, ''] }));
  assert.deepEqual(a.papers, []);
  assert.equal(a.pre_exemption.percentage, null);
});

test('attendance: unexpected columns or a missing table fail loudly', () => {
  assert.throws(() => parseAttendance(attendancePage().replace('<th>LD</th>', '<th>XX</th>')), /unknown columns: XX/);
  assert.throws(() => parseAttendance(attendancePage().replace('Paper Name', 'Subject')), PortalCompatibilityError);
  assert.throws(() => parseAttendance('<h3>Semester I Attendance</h3><p>none</p>'), PortalCompatibilityError);
  assert.throws(() => parseAttendance(attendancePage({ rows: [], totals: null, pre: null, post: null })), PortalCompatibilityError);
});

test('internal assessment: components, decimals and totals', () => {
  const ia = parseInternalAssessment(internalAssessmentPage());
  assert.equal(ia.semester, 1);
  assert.deepEqual(ia.papers[0], {
    paper_name: 'Example Paper A',
    class_test: { maximum: 10, obtained: 8, applicable: true },
    assignment: { maximum: 10, obtained: 7.5, applicable: true },
    attendance: { maximum: 5, obtained: 4, applicable: true },
    total: { maximum: 25, obtained: 19.5, applicable: true },
  });
});

test('continuous assessment: Not Applicable is a flag, not a number', () => {
  const ca = parseContinuousAssessment(continuousAssessmentPage());
  assert.deepEqual(ca.papers[1].tutorial_activities, { maximum: null, obtained: null, applicable: false });
  assert.deepEqual(ca.papers[1].total, { maximum: 5, obtained: 5, applicable: true });
  assert.ok(!('class_test' in ca.papers[0]));
});

test('assessment: no rows, or a single message row, is an empty list; a changed header fails', () => {
  assert.deepEqual(parseInternalAssessment(internalAssessmentPage({ rows: [] })).papers, []);
  assert.deepEqual(parseContinuousAssessment(continuousAssessmentPage({ rows: [['No records found']] })).papers, []);
  assert.throws(() => parseInternalAssessment(internalAssessmentPage().replace('Class Test', 'Quiz')), PortalCompatibilityError);
});

const cleanup = [];
afterEach(async () => { while (cleanup.length) await cleanup.pop()(); });

test('the academics stage walks every semester through the dashboard links, reads only, and matches the schema', async () => {
  const p = await startFakePortal();
  cleanup.push(p.close);
  const result = await scrape({ credentials: { email: FAKE_EMAIL, password: FAKE_PASSWORD }, stages: ['academics'], client: p.client });
  assert.deepEqual(result.errors, []);
  assert.deepEqual(result.academics.semesters.map((s) => s.number), [1, 2]);
  assert.equal(result.academics.semesters[0].attendance.papers[0].months[0].late_joining.lectures, 1);
  assert.equal(result.academics.semesters[1].attendance.papers[0].months[0].late_joining, null);
  assert.equal(result.academics.semesters[1].continuous_assessment.papers[1].tutorial_activities.applicable, false);
  validate('academics', result.academics);
  validate('result', result);
  const paths = p.requests.filter((r) => r.method === 'GET').map((r) => r.path);
  for (const id of [101, 102]) {
    for (const kind of ['semester_attenadance', 'internal_assessment_marks', 'continuous_assessment_marks']) assert.ok(paths.includes(`/${kind}/${id}`));
  }
  assert.ok(p.requests.every((r) => r.method === 'GET' || r.path === '/signin'));
});
