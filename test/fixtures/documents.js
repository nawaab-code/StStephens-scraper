/**
 * Made-up documents shaped like the DRAFT schemas. They prove the schemas
 * accept what they describe; they say nothing about the real portal.
 */
module.exports = {
  dashboard: {
    student: {
      name: 'Test Student',
      date_of_birth: '2000-01-31',
      programme: 'Example Programme',
      email: 'student@example.test',
      mobile: '9000000000',
      college_id: 'TEST-0001',
      enrollment_number: 'ENR-TEST-0001',
      roll_number: 'ROLL-TEST-0001',
      father_name: null,
      mother_name: null,
    },
    semesters: [{ number: 1, label: 'Semester 1' }, { number: 2, label: 'Semester 2' }],
  },
  academics: {
    semesters: [
      {
        number: 1,
        attendance: {
          papers: [
            {
              paper_name: 'Example Paper A',
              months: [{
                academic_year: '2030-2031',
                month: 'June',
                lectures: { held: 10, attended: 9, percentage: 90 },
                tutorials: { held: null, attended: null, percentage: null },
                practicals: { held: 2, attended: 2, percentage: 100 },
                late_joining: { lectures: 1, tutorials: null, practicals: null },
              }],
            },
          ],
          totals: {
            lectures: { held: 10, attended: 9, percentage: 90 },
            tutorials: { held: null, attended: null, percentage: null },
            practicals: { held: 2, attended: 2, percentage: 100 },
            late_joining: null,
          },
          pre_exemption: { held: 12, attended: 11, percentage: 91.67 },
          post_exemption: { held: 12, attended: 12, percentage: 100 },
        },
        internal_assessment: {
          papers: [{
            paper_name: 'Example Paper A',
            class_test: { maximum: 10, obtained: 8, applicable: true },
            assignment: { maximum: 10, obtained: 7.5, applicable: true },
            attendance: { maximum: 5, obtained: 4, applicable: true },
            total: { maximum: 25, obtained: 19.5, applicable: true },
          }],
        },
        continuous_assessment: {
          papers: [{
            paper_name: 'Example Paper A',
            tutorial_activities: { maximum: null, obtained: null, applicable: false },
            attendance: { maximum: 5, obtained: 5, applicable: true },
            total: { maximum: 5, obtained: 5, applicable: true },
          }],
        },
      },
      { number: 2, attendance: null, internal_assessment: { papers: [] }, continuous_assessment: null },
    ],
  },
  timetable: {
    days: [
      { day: 'monday', slots: [{ start: '09:00', end: '09:50', title: 'Example Course One', course_code: 'EX101', kind: 'lecture', room: 'Room 1', teacher: null }] },
      { day: 'tuesday', slots: [] },
    ],
  },
  calendar: {
    events: [
      { title: 'Example term begins', start: '2026-08-03', end: null },
      { title: 'Example break', start: '2026-10-19', end: '2026-10-23', category: 'Holiday', description: null },
    ],
  },
  academic_history: {
    cgpa: 8.5,
    terms: [
      {
        semester: 1,
        label: null,
        sgpa: 8.5,
        courses: [{ course_code: 'EX101', title: 'Example Course One', credits: 4, grade: 'A', grade_point: 9, marks_obtained: 80, marks_maximum: 100 }],
      },
    ],
  },
};
