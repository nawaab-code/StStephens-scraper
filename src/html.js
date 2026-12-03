/**
 * A tiny, tolerant reader for the few HTML shapes the sign-in code needs
 * (forms and their fields). It is not a general parser, and it is not used for
 * the pages behind the login, which have not been seen yet.
 *
 * Known limit: a tag's attributes are matched up to the first `>`, so a `>`
 * inside a quoted attribute value would cut a tag short. The portal's form
 * tags do not do that.
 */

/** Removes comments, scripts and styles, so commented-out or scripted markup is never read as real. */
function stripNonContent(html) {
  return String(html)
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<script\b[\s\S]*?<\/script\s*>/gi, '')
    .replace(/<style\b[\s\S]*?<\/style\s*>/gi, '');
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
