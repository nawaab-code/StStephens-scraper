/**
 * Parser for the attendance dashboard (`/semester_attenadance_dashboard`),
 * written from the shape of a real signed-in page. Pure: HTML in, data out.
 *
 * The page has one panel per semester ("Semester 1", "Semester 2", ...) with
 * three buttons: attendance, internal assessment and continuous assessment.
 * Each button links to a page for that semester, identified by a number the
 * portal assigns. The links are read from the page and never built from
 * guesses, because the numbers are the portal's own.
 */
const { PortalCompatibilityError } = require('../errors');
const { stripNonContent } = require('../html');

const KINDS = Object.freeze({
  attendance: /\/semester_attenadance\/(\d+)\b/,
  internal_assessment: /\/internal_assessment_marks\/(\d+)\b/,
  continuous_assessment: /\/continuous_assessment_marks\/(\d+)\b/,
});

/**
 * @param {string} html
 * @returns {{ number: number, label: string, portal_id: number|null, paths: { attendance: string|null, internal_assessment: string|null, continuous_assessment: string|null } }[]}
 * @throws {PortalCompatibilityError} no semester panel was found
 */
function parseSemesterList(html) {
  const clean = stripNonContent(html);
  const headings = [...clean.matchAll(/<h3\b[^>]*class="[^"]*\bpanel-title\b[^"]*"[^>]*>([\s\S]*?)<\/h3>/gi)];
  const semesters = [];
  headings.forEach((heading, i) => {
    const label = heading[1].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    const number = /^Semester\s+(\d+)$/i.exec(label);
    if (!number) return;
    const end = i + 1 < headings.length ? headings[i + 1].index : clean.length;
    const segment = clean.slice(heading.index, end);

    const paths = {};
    let portalId = null;
    for (const [kind, pattern] of Object.entries(KINDS)) {
      const link = [...segment.matchAll(/href\s*=\s*"([^"]+)"/gi)].map((m) => m[1]).find((href) => pattern.test(href));
      paths[kind] = link ? new URL(link, 'https://portal.invalid').pathname : null;
      if (link && portalId === null) portalId = Number(pattern.exec(link)[1]);
    }
    semesters.push({ number: Number(number[1]), label, portal_id: portalId, paths });
  });
  if (semesters.length === 0) throw new PortalCompatibilityError('The attendance dashboard has no semester panels; its layout may have changed.');
  return semesters;
}

module.exports = { parseSemesterList };
