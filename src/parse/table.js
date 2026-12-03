/**
 * Shared helpers for reading the portal's HTML tables. Pure: HTML in, data out.
 */
const { stripNonContent, decodeEntities } = require('../html');
const { PortalCompatibilityError } = require('../errors');

/** Visible text of an HTML fragment: tags removed, entities decoded, whitespace collapsed. */
function textOf(fragment) {
  return decodeEntities(String(fragment).replace(/<[^>]+>/g, ' ').replace(/&nbsp;/gi, ' ')).replace(/\s+/g, ' ').trim();
}

/**
 * Every row of the page's first table as cells.
 * @returns {{ header: boolean, cells: { text: string, colspan: number }[] }[]}
 */
function readTable(html) {
  const clean = stripNonContent(html);
  const table = /<table\b[^>]*>([\s\S]*?)<\/table\s*>/i.exec(clean);
  if (!table) throw new PortalCompatibilityError('The page has no table; its layout may have changed.');
  const rows = [];
  for (const row of table[1].matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr\s*>/gi)) {
    const cells = [];
    for (const cell of row[1].matchAll(/<(td|th)\b([^>]*)>([\s\S]*?)<\/\1\s*>/gi)) {
      const span = /\bcolspan\s*=\s*["']?(\d+)/i.exec(cell[2]);
      cells.push({ text: textOf(cell[3]), colspan: span ? Number(span[1]) : 1, tag: cell[1].toLowerCase() });
    }
    rows.push({ header: cells.length > 0 && cells.every((c) => c.tag === 'th'), cells });
  }
  return rows;
}

/** A number from a cell. Blank or anything else that is not a plain number is null. */
function numberOrNull(text) {
  const t = String(text).replace(/%/g, '').replace(/,/g, '').trim();
  return /^-?\d+(\.\d+)?$/.test(t) ? Number(t) : null;
}

const ROMAN = { I: 1, V: 5, X: 10, L: 50, C: 100 };

function romanToInt(text) {
  const letters = [...text.toUpperCase()];
  if (letters.length === 0 || letters.some((l) => !(l in ROMAN))) return null;
  let total = 0;
  letters.forEach((l, i) => {
    const value = ROMAN[l];
    total += i + 1 < letters.length && value < ROMAN[letters[i + 1]] ? -value : value;
  });
  return total;
}

/**
 * The semester a page is about, from its heading ("Semester IV Attendance").
 * @throws {PortalCompatibilityError} no semester number in the heading
 */
function semesterFromHeading(html) {
  const clean = stripNonContent(html);
  for (const heading of clean.matchAll(/<h3\b[^>]*>([\s\S]*?)<\/h3\s*>/gi)) {
    const match = /\bSemester\s+([IVXLC]+|\d+)\b/i.exec(textOf(heading[1]));
    if (match) {
      const number = /^\d+$/.test(match[1]) ? Number(match[1]) : romanToInt(match[1]);
      if (number) return number;
    }
  }
  throw new PortalCompatibilityError('The page has no semester heading; its layout may have changed.');
}

module.exports = { readTable, textOf, numberOrNull, semesterFromHeading, romanToInt };
