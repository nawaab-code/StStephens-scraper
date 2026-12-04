const { test } = require('node:test');
const assert = require('node:assert/strict');
const util = require('node:util');
const { CookieJar } = require('../src/cookieJar');

test('stores, replaces and sends cookies', () => {
  const jar = new CookieJar();
  assert.equal(jar.header(), null);
  jar.set('a=1; Path=/; HttpOnly; Secure');
  jar.set('b=2');
  jar.set('a=3');
  assert.equal(jar.header(), 'a=3; b=2');
  assert.equal(jar.size, 2);
});

test('Max-Age of zero and a past Expires delete the cookie', () => {
  const jar = new CookieJar();
  jar.set('a=1');
  jar.set('b=1');
  jar.set('a=; Max-Age=0');
  jar.set('b=1; Expires=Thu, 01 Jan 1970 00:00:00 GMT');
  assert.equal(jar.size, 0);
});

test('reads Set-Cookie from fetch Headers', () => {
  const jar = new CookieJar();
  const headers = new Headers();
  headers.append('set-cookie', 'a=1; Path=/');
  headers.append('set-cookie', 'b=2; Path=/');
  jar.setFromHeaders(headers);
  assert.deepEqual(jar.names(), ['a', 'b']);
});

test('values never show in toString, JSON or inspect', () => {
  const jar = new CookieJar();
  jar.set('ci_session=secretvalue');
  for (const text of [String(jar), JSON.stringify(jar), util.inspect(jar)]) assert.ok(!text.includes('secretvalue'));
});

test('clear forgets everything', () => {
  const jar = new CookieJar();
  jar.set('a=1');
  jar.clear();
  assert.equal(jar.header(), null);
});
