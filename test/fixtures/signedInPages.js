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

module.exports = { profilePage, semesterDashboardPage };
