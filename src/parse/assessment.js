/**
 * Parsers for a semester's internal assessment page
 * (`/internal_assessment_marks/<id>`) and continuous assessment page
 * (`/continuous_assessment_marks/<id>`), written from the shape of real
 * signed-in pages. Pure: HTML in, data out.
 *
 * Both pages have one table with one row per paper. Each component is a pair
 * of cells, max marks then marks obtained. A component the paper does not use
 * reads "Not Applicable" in both cells. A semester with nothing yet has no
 * paper rows (or a single message cell), which is an empty list, not an error.
 *
 * - Internal assessment: class test, assignment, attendance, then the IA total.
 * - Continuous assessment: tutorial activities, attendance, then the total.
 */
const { PortalCompatibilityError } = require('../errors');
const { readTable, numberOrNull, semesterFromHeading } = require('./table');

const NOT_APPLICABLE = /^not applicable$/i;

/** A max and obtained pair from two cells. */
function component(maxText, obtainedText) {
  const applicable = !(NOT_APPLICABLE.test(maxText) || NOT_APPLICABLE.test(obtainedText));
  return {
    maximum: applicable ? numberOrNull(maxText) : null,
    obtained: applicable ? numberOrNull(obtainedText) : null,
    applicable,
  };
}

function parseAssessment(html, { names, firstHeaders }) {
  const semester = semesterFromHeading(html);
  const rows = readTable(html);
  const headerTexts = rows.filter((r) => r.header).flatMap((r) => r.cells.map((c) => c.text));
  for (const expected of firstHeaders) {
    if (!headerTexts.includes(expected)) throw new PortalCompatibilityError(`The assessment table has no "${expected}" column; its layout may have changed.`);
  }
  const cellsPerRow = 1 + names.length * 2;
  const papers = [];
  for (const row of rows) {
    if (row.header || row.cells.length !== cellsPerRow) continue; // header rows and message rows
    const texts = row.cells.map((c) => c.text);
    const paper = { paper_name: texts[0] };
    names.forEach((name, i) => {
      paper[name] = component(texts[1 + i * 2], texts[2 + i * 2]);
    });
    papers.push(paper);
  }
  return { semester, papers };
}

/** @returns {{ semester: number, papers: { paper_name: string, class_test: object, assignment: object, attendance: object, total: object }[] }} */
function parseInternalAssessment(html) {
  return parseAssessment(html, {
    names: ['class_test', 'assignment', 'attendance', 'total'],
    firstHeaders: ['Class Test', 'Assignment', 'Attendance', 'IA'],
  });
}

/** @returns {{ semester: number, papers: { paper_name: string, tutorial_activities: object, attendance: object, total: object }[] }} */
function parseContinuousAssessment(html) {
  return parseAssessment(html, {
    names: ['tutorial_activities', 'attendance', 'total'],
    firstHeaders: ['Tutorial Activities', 'Attendance', 'Continuous Assessment'],
  });
}

module.exports = { parseInternalAssessment, parseContinuousAssessment };
