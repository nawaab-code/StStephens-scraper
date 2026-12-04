const { test } = require('node:test');
const assert = require('node:assert/strict');
const { parseProfile } = require('../src/parse/profile');
const { parseSemesterList } = require('../src/parse/semesters');
const { PortalCompatibilityError } = require('../src/errors');
const { profilePage, semesterDashboardPage } = require('./fixtures/signedInPages');

test('profile: every labelled value is read', () => {
  assert.deepEqual(parseProfile(profilePage()), {
    name: 'Test Student',
    date_of_birth: '2000-01-31',
    programme: 'Example Programme',
    email: 'student@example.test',
    mobile: '9000000000',
    college_id: 'TEST-0001',
    enrollment_number: 'ENR-TEST-0001',
    roll_number: 'ROLL-TEST-0001',
    father_name: 'Test Parent One',
    mother_name: 'Test Parent Two',
  });
});

test('profile: blank values are null and an odd date is dropped, not guessed', () => {
  const p = parseProfile(profilePage({ mobile: '  ', dob: '31/01/2000', mother: '' }));
  assert.equal(p.mobile, null);
  assert.equal(p.date_of_birth, null);
  assert.equal(p.mother_name, null);
});

test('profile: entities are decoded and unknown labels are ignored', () => {
  const html = profilePage({ name: 'A &amp; B Student' }).replace('</div></div></div></div></div></body>', '<div class="alert alert-info"><strong>Shoe size</strong></div><div class="alert alert-success"><strong>9</strong></div></div></div></div></div></div></body>');
  assert.equal(parseProfile(html).name, 'A & B Student');
  assert.ok(!('shoe_size' in parseProfile(html)));
});

test('profile: a page without a name is a compatibility error', () => {
  assert.throws(() => parseProfile('<html><body><h3>Profile Details</h3></body></html>'), PortalCompatibilityError);
});

test('semesters: reads each panel and the three links from the page', () => {
  const list = parseSemesterList(semesterDashboardPage([{ n: 1, id: 7 }, { n: 2, id: 9 }]));
  assert.deepEqual(list.map((s) => [s.number, s.label, s.portal_id]), [[1, 'Semester 1', 7], [2, 'Semester 2', 9]]);
  assert.deepEqual(list[1].paths, {
    attendance: '/semester_attenadance/9',
    internal_assessment: '/internal_assessment_marks/9',
    continuous_assessment: '/continuous_assessment_marks/9',
  });
});

test('semesters: a missing button is null, and a page with no panels is an error', () => {
  const html = semesterDashboardPage([{ n: 3, id: 5 }]).replace(/<a[^>]*continuous[\s\S]*?<\/a>/, '');
  assert.equal(parseSemesterList(html)[0].paths.continuous_assessment, null);
  assert.throws(() => parseSemesterList('<html><body><h3>Nothing</h3></body></html>'), PortalCompatibilityError);
});
