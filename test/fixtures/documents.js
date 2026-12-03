/**
 * Made-up documents shaped like the DRAFT schemas. They prove the schemas
 * accept what they describe; they say nothing about the real portal.
 */
module.exports = {
  dashboard: {
    student: { name: 'Test Student', email: 'student@example.test', roll_number: 'TEST-0001', programme: 'Example Programme', year: 1, semester: 1 },
    courses: [
      { code: 'EX101', title: 'Example Course One', credits: 4 },
      { code: null, title: 'Example Course Two' },
    ],
  },
  academics: {
    courses: [
      {
        course_code: 'EX101',
        title: 'Example Course One',
        attendance: { classes_held: 20, classes_attended: 18, percentage: 90 },
        marks: [
          { component: 'Internal test', obtained: 8, maximum: 10 },
          { component: 'Assignment', obtained: null, maximum: 5, remark: 'Absent' },
        ],
      },
      { course_code: null, title: 'Example Course Two' },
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
