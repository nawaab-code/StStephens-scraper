/**
 * Parser for the profile page (`/profile_info`), written from the shape of a
 * real signed-in page. Pure: HTML in, data out, no network.
 *
 * The page shows the details as pairs of boxes in the page's own markup:
 * a label in a `div.alert-info` followed by its value in a `div.alert-success`.
 */
const { PortalCompatibilityError } = require('../errors');
const { stripNonContent, decodeEntities } = require('../html');

/** Label shown by the portal -> key in the result. */
const LABELS = Object.freeze({
  'Name': 'name',
  'DOB': 'date_of_birth',
  'Programme': 'programme',
  'Email': 'email',
  'Mobile': 'mobile',
  'CollegeID': 'college_id',
  'Enrollment No.': 'enrollment_number',
  'Roll No.': 'roll_number',
  "Father's Name": 'father_name',
  "Mother's Name": 'mother_name',
});

const textOf = (html) => decodeEntities(html.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
const orNull = (value) => (value === undefined || value === '' ? null : value);
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * @param {string} html
 * @returns {Record<string, string|null>} one key per label in LABELS, null when the portal shows no value
 * @throws {PortalCompatibilityError} the page has no name, so it is not the profile page this code knows
 */
function parseProfile(html) {
  const boxes = [...stripNonContent(html).matchAll(/<div\b[^>]*class="[^"]*\balert-(info|success)\b[^"]*"[^>]*>([\s\S]*?)<\/div>/gi)]
    .map((m) => ({ kind: m[1].toLowerCase(), text: textOf(m[2]) }));

  const profile = Object.fromEntries(Object.values(LABELS).map((key) => [key, null]));
  for (let i = 0; i + 1 < boxes.length; i += 1) {
    if (boxes[i].kind !== 'info' || boxes[i + 1].kind !== 'success') continue;
    const key = LABELS[boxes[i].text];
    if (key) profile[key] = orNull(boxes[i + 1].text);
  }

  if (profile.name === null) throw new PortalCompatibilityError('The profile page has no name; its layout may have changed.');
  // A date in any other shape is dropped rather than guessed at.
  if (profile.date_of_birth !== null && !ISO_DATE.test(profile.date_of_birth)) profile.date_of_birth = null;
  return profile;
}

module.exports = { parseProfile, LABELS };
