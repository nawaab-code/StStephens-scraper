/**
 * Parser for a semester's attendance page (`/semester_attenadance/<id>`),
 * written from the shape of real signed-in pages. Pure: HTML in, data out.
 *
 * The page has one table. Its header row names the columns: the paper, the
 * academic year, the month, then counts for lectures (LD, LA, LA %), tutorials
 * (TH, TA, TA %) and practicals (PH, PA, PA %), and for some semesters three
 * late-joining columns (LJL, LJT, LJP). There is one data row per paper and
 * month. After them come a "Total" row and two summary rows for the attendance
 * before and after exemptions. Blank cells are null.
 */
const { PortalCompatibilityError } = require('../errors');
const { readTable, numberOrNull, semesterFromHeading } = require('./table');

const COUNTS = ['lectures', 'tutorials', 'practicals'];
// Header text -> [group, field].
const COLUMNS = Object.freeze({
  'LD': ['lectures', 'held'], 'LA': ['lectures', 'attended'], 'LA %': ['lectures', 'percentage'],
  'TH': ['tutorials', 'held'], 'TA': ['tutorials', 'attended'], 'TA %': ['tutorials', 'percentage'],
  'PH': ['practicals', 'held'], 'PA': ['practicals', 'attended'], 'PA %': ['practicals', 'percentage'],
  'LJL': ['late_joining', 'lectures'], 'LJT': ['late_joining', 'tutorials'], 'LJP': ['late_joining', 'practicals'],
});

function emptyCounts(hasLateJoining) {
  const counts = Object.fromEntries(COUNTS.map((g) => [g, { held: null, attended: null, percentage: null }]));
  counts.late_joining = hasLateJoining ? { lectures: null, tutorials: null, practicals: null } : null;
  return counts;
}

/** Fills the count groups from cells that line up with `columns` (one entry per metric column). */
function fillCounts(columns, values, hasLateJoining) {
  const counts = emptyCounts(hasLateJoining);
  columns.forEach((column, i) => {
    if (!column) return;
    const [group, field] = column;
    if (counts[group]) counts[group][field] = numberOrNull(values[i] ?? '');
  });
  return counts;
}

/** `Total: 85.5 %` -> 85.5; blank or malformed -> null. */
function percentageFromTotal(text) {
  const match = /Total:\s*(-?\d+(?:\.\d+)?)\s*%?/i.exec(text);
  return match ? Number(match[1]) : null;
}

/**
 * @param {string} html
 * @returns {{ semester: number, papers: object[], totals: object|null, pre_exemption: object|null, post_exemption: object|null }}
 * @throws {PortalCompatibilityError} the table is not the attendance table this code knows
 */
function parseAttendance(html) {
  const semester = semesterFromHeading(html);
  const rows = readTable(html);
  const header = rows.find((r) => r.header);
  if (!header || header.cells[0].text !== 'Paper Name' || header.cells[1].text !== 'Year' || header.cells[2].text !== 'Month') {
    throw new PortalCompatibilityError('The attendance table does not start with Paper Name, Year and Month.');
  }
  const names = header.cells.slice(3).map((c) => c.text);
  const unknown = names.filter((n) => !(n in COLUMNS));
  if (unknown.length) throw new PortalCompatibilityError(`The attendance table has unknown columns: ${unknown.join(', ')}.`);
  const columns = names.map((n) => COLUMNS[n]);
  const hasLateJoining = names.some((n) => COLUMNS[n][0] === 'late_joining');

  const papers = [];
  let totals = null;
  const summaries = { pre: null, post: null };
  for (const row of rows) {
    if (row.header || row.cells.length === 0) continue;
    const first = row.cells[0].text;

    if (row.cells.length === header.cells.length && row.cells[0].colspan === 1) {
      const [paperName, academicYear, month, ...values] = row.cells.map((c) => c.text);
      let paper = papers.find((p) => p.paper_name === paperName);
      if (!paper) {
        paper = { paper_name: paperName, months: [] };
        papers.push(paper);
      }
      paper.months.push({
        academic_year: academicYear || null,
        month: month || null,
        ...fillCounts(columns, values, hasLateJoining),
      });
    } else if (/^Total$/i.test(first)) {
      totals = fillCounts(columns, row.cells.slice(1).map((c) => c.text), hasLateJoining);
    } else {
      const kind = /^(Pre|Post)\s+Exemption\b/i.exec(first);
      if (kind) {
        // Label, the sum of held, its count, the sum attended, its count, then "Total: n %".
        const texts = row.cells.map((c) => c.text);
        summaries[kind[1].toLowerCase()] = {
          held: numberOrNull(texts[2] ?? ''),
          attended: numberOrNull(texts[4] ?? ''),
          percentage: percentageFromTotal(texts[5] ?? ''),
        };
      }
    }
  }
  if (papers.length === 0 && totals === null) {
    throw new PortalCompatibilityError('The attendance table has no data rows and no total.');
  }
  return { semester, papers, totals, pre_exemption: summaries.pre, post_exemption: summaries.post };
}

module.exports = { parseAttendance };
