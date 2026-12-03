const { test } = require('node:test');
const assert = require('node:assert/strict');
const { stripNonContent, parseAttributes, extractForms } = require('../src/html');

test('comments, scripts and styles are removed before anything is read', () => {
  const html = '<!-- <form id="a"></form> --><script>var x = "<form id=b>";</script><style>.x{}</style><form id="c"></form>';
  assert.deepEqual(extractForms(html).map((f) => f.attrs.id), ['c']);
  assert.ok(!stripNonContent(html).includes('id="a"'));
});

test('attributes: quoted, single-quoted, bare and valueless', () => {
  assert.deepEqual(parseAttributes(`type="email" NAME='a&amp;b' value=x required`), { type: 'email', name: 'a&b', value: 'x', required: '' });
});

test('forms list their named fields and ignore unnamed ones', () => {
  const [form] = extractForms('<form method=post action=/x><input type=text name=a><input type=hidden name=t value=1><input type=submit><select name=s></select></form>');
  assert.deepEqual(form.fields.map((f) => [f.name, f.type, f.value]), [['a', 'text', ''], ['t', 'hidden', '1'], ['s', 'select', '']]);
});
