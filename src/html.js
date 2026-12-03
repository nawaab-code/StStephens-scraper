/**
 * A tiny, tolerant reader for the few HTML shapes the sign-in code needs
 * (forms and their fields). It is not a general parser, and it is not used for
 * the pages behind the login, which have not been seen yet.
 *
 * Known limit: a tag's attributes are matched up to the first `>`, so a `>`
 * inside a quoted attribute value would cut a tag short. The portal's form
 * tags do not do that.
 */

/**
 * Removes every region that starts at `open` and runs to the next `close`
 * (or to the end of the text when it never closes). Linear: it scans with
 * `indexOf` and never backtracks. `open` and `close` are lower case and are
 * matched case-insensitively.
 */
function removeRegions(text, open, close, closeSkipsToTagEnd = false) {
  const lower = text.toLowerCase();
  let out = '';
  let from = 0;
  for (;;) {
    const start = lower.indexOf(open, from);
    if (start === -1) return out + text.slice(from);
    out += text.slice(from, start);
    const closeAt = lower.indexOf(close, start + open.length);
    if (closeAt === -1) return out;
    from = closeAt + close.length;
    if (closeSkipsToTagEnd) {
      // A closing tag may carry spaces or other junk before its `>`.
      const tagEnd = lower.indexOf('>', from);
      if (tagEnd === -1) return out;
      from = tagEnd + 1;
    }
  }
}

/**
 * Removes comments, scripts and styles, so commented-out or scripted markup is
 * never read as real. It repeats until nothing changes, because removing one
 * region can join the text on either side into a new one.
 */
function stripNonContent(html) {
  let text = String(html);
  for (let previous = null; previous !== text;) {
    previous = text;
    text = removeRegions(text, '<!--', '-->');
    text = removeRegions(text, '<script', '</script', true);
    text = removeRegions(text, '<style', '</style', true);
  }
  return text;
}

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", '#39': "'" };

function decodeEntities(text) {
  return text.replace(/&(amp|lt|gt|quot|apos|#39);/g, (_, name) => ENTITIES[name]);
}

/** Attributes of one tag's attribute text, names lower-cased. */
function parseAttributes(text) {
  const attrs = {};
  const pattern = /([^\s"'<>/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g;
  for (let match = pattern.exec(text); match; match = pattern.exec(text)) {
    const value = match[2] ?? match[3] ?? match[4] ?? '';
    attrs[match[1].toLowerCase()] = decodeEntities(value);
  }
  return attrs;
}

/**
 * Every `<form>` in the page with its attributes and its fields
 * (`input`, `textarea` and `select` elements that have a name).
 * @returns {{ attrs: Record<string,string>, fields: { tag: string, name: string, type: string, value: string }[] }[]}
 */
function extractForms(html) {
  const clean = stripNonContent(html);
  const forms = [];
  const formPattern = /<form\b([^>]*)>([\s\S]*?)<\/form\s*>/gi;
  for (let form = formPattern.exec(clean); form; form = formPattern.exec(clean)) {
    const fields = [];
    const fieldPattern = /<(input|textarea|select)\b([^>]*)>/gi;
    for (let field = fieldPattern.exec(form[2]); field; field = fieldPattern.exec(form[2])) {
      const attrs = parseAttributes(field[2]);
      if (!attrs.name) continue;
      const tag = field[1].toLowerCase();
      const type = tag === 'input' ? (attrs.type || 'text').toLowerCase() : tag;
      fields.push({ tag, name: attrs.name, type, value: attrs.value ?? '' });
    }
    forms.push({ attrs: parseAttributes(form[1]), fields });
  }
  return forms;
}

module.exports = { stripNonContent, parseAttributes, extractForms, decodeEntities };
