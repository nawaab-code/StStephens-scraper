/**
 * Hand-made pages, written from the SHAPE of real signed-in pages (see
 * docs/portal-notes.md). Every value is invented and every address is under
 * example.test. Nothing was copied from a real page.
 */

const box = (label, value) => `
  <div class="row">
    <div class="col-sm-6"><div class="alert alert-info">
  <strong>${label}</strong>
</div></div>
    <div class="col-sm-6"><div class="alert alert-success">
  <strong>${value}</strong>
</div></div>
  </div>`;

function profilePage(values = {}) {
  const v = {
    name: 'Test Student',
    dob: '2000-01-31',
    programme: 'Example Programme',
    email: 'student@example.test',
    mobile: '9000000000',
    collegeId: 'TEST-0001',
    enrollment: 'ENR-TEST-0001',
    roll: 'ROLL-TEST-0001',
    father: 'Test Parent One',
    mother: 'Test Parent Two',
    ...values,
  };
  return `<!DOCTYPE html><html><head><title></title></head><body>
<div class="container-fluid" id="white-bg"><div class="container"><div class="wrapper">
<h3>Profile Details</h3><hr>
<div class="panel panel-default"><div class="panel-heading"><h4>Profile Details</h4></div>
<div class="panel-body">
${box('Name', v.name)}${box('DOB', v.dob)}${box('Programme', v.programme)}${box('Email', v.email)}
${box('Mobile', v.mobile)}${box('CollegeID', v.collegeId)}${box('Enrollment No.', v.enrollment)}
${box('Roll No.', v.roll)}${box("Father&#39;s Name", v.father).replace('&#39;', "'")}${box("Mother's Name", v.mother)}
</div></div></div></div></div></body></html>`;
}

function semesterDashboardPage(semesters = [{ n: 1, id: 101 }, { n: 2, id: 102 }]) {
  const panels = semesters.map(({ n, id }) => `
  <div class="panel panel-default"><div class="panel-heading"><h3 class="panel-title">Semester ${n}</h3></div>
  <div class="panel-body">
    <a class="btn btn-success btn-lg btn-block" href="https://portal.example.test/semester_attenadance/${id}">Attendance</a>
    <a class="btn btn-warning btn-lg btn-block" href="https://portal.example.test/internal_assessment_marks/${id}">Internal Assessment</a>
    <a class="btn btn-info btn-lg btn-block" href="https://portal.example.test/continuous_assessment_marks/${id}">Continuous Assessment</a>
  </div></div>`).join('');
  return `<!DOCTYPE html><html><body><div class="container-fluid" id="white-bg">
<h3>Attendance and IA/ CA Dash Board</h3>${panels}</div></body></html>`;
}

const COLS = ['LD', 'LA', 'LA %', 'TH', 'TA', 'TA %', 'PH', 'PA', 'PA %'];
const td = (v) => `<td>${v ?? ''}</td>`;

/**
 * An attendance page. `months` rows are [paper, year, month, ...values] with
 * one value per column (blank is ''); `late` adds the three late-joining columns.
 */
function attendancePage({ title = 'Semester I Attendance', rows, late = false, totals, pre, post } = {}) {
  const cols = late ? [...COLS, 'LJL', 'LJT', 'LJP'] : COLS;
  const width = cols.length;
  const dataRows = (rows ?? [
    ['Example Paper A', '2030-2031', 'June', 10, 9, '90.00', 4, 4, '100.00', '', '', '', ...(late ? [1, 0, 0] : [])].slice(0, 3 + width),
    ['Example Paper A', '2030-2031', 'July', 8, 6, '75.00', 4, 3, '75.00', 2, 2, '100.00', ...(late ? ['', '', ''] : [])].slice(0, 3 + width),
    ['Example Paper B', '2030-2031', 'June', 6, 6, '100.00', '', '', '', '', '', '', ...(late ? ['', '', ''] : [])].slice(0, 3 + width),
  ]).map((r) => `<tr>${r.map(td).join('')}</tr>`).join('');
  const totalRow = totals === null ? '' : `<tr><td colspan="3">Total</td>${(totals ?? Array(width).fill(1)).map(td).join('')}</tr>`;
  const summary = (label, formula, held, attended, percent) => `<tr><td>${label}</td><td colspan="2">LD + TH + PH</td>${td(held)}<td colspan="3">${formula}</td>${td(attended)}<td colspan="4">Total: ${percent} %</td></tr>`;
  const pres = pre === null ? '' : summary('Pre Exemption Semester I %', 'LA + TA + PA', ...(pre ?? [30, 27, '90.00']));
  const posts = post === null ? '' : summary('Post Exemption Semester I %', 'LA + TA + PA + EXM + EXECA + EXSP', ...(post ?? [30, 28, '93.33']));
  return `<!DOCTYPE html><html><body><div class="container-fluid" id="white-bg"><div class="row">
<div class="panel panel-default"><div class="panel-heading"><h3>${title}</h3></div>
<div class="panel-body"><label class="control-label">Student Name : Test Student</label><label class="control-label">College ID : TEST-0001</label></div>
<div class="panel-body"><div class="table-responsive"><table class="table table-bordered">
<thead><tr><th>Paper Name</th><th>Year</th><th>Month</th>${cols.map((c) => `<th>${c}</th>`).join('')}</tr></thead>
<tbody>${dataRows}${totalRow}${pres}${posts}</tbody></table></div>
<p>Please Note : contact your teacher. Abbreviation: LD: Lecture Delivered</p></div></div></div></div></body></html>`;
}

const headerRow = (groups) => `<tr><th>#</th>${groups.map((g) => `<th colspan="2">${g}</th>`).join('')}</tr><tr><th>Paper Name</th>${groups.map((g, i) => (i === groups.length - 1 ? '<th>Total</th><th>Marks Obtained</th>' : '<th>Max Marks</th><th>Marks Obtained</th>')).join('')}</tr>`;

/** An assessment page; each row is [paper, ...values] with two values per group. */
function assessmentPage({ title, groups, rows }) {
  const body = rows.map((r) => `<tr>${r.map(td).join('')}</tr>`).join('');
  return `<!DOCTYPE html><html><body><div class="container-fluid" id="white-bg"><div class="row">
<div class="panel panel-default"><div class="panel-heading"><h3>${title}</h3></div>
<div class="panel-body"><table class="table table-bordered"><thead>${headerRow(groups)}</thead><tbody>${body}</tbody></table></div></div></div></div></body></html>`;
}

const internalAssessmentPage = ({ title = 'Semester I Internal Assessment Marks Details', rows } = {}) => assessmentPage({
  title,
  groups: ['Class Test', 'Assignment', 'Attendance', 'IA'],
  rows: rows ?? [['Example Paper A', 10, 8, 10, '7.5', 5, 4, 25, '19.5'], ['Example Paper B', 10, 9, 10, 10, 5, 5, 25, 24]],
});

const continuousAssessmentPage = ({ title = 'Semester I Continuous Assessment Marks Details', rows } = {}) => assessmentPage({
  title,
  groups: ['Tutorial Activities', 'Attendance', 'Continuous Assessment'],
  rows: rows ?? [['Example Paper A', 10, 9, 5, 4, 15, 13], ['Example Paper B', 'Not Applicable', 'Not Applicable', 5, 5, 5, 5]],
});

module.exports = { profilePage, semesterDashboardPage, attendancePage, internalAssessmentPage, continuousAssessmentPage };
