/**
 * A local fake portal for tests: a plain HTTP server on 127.0.0.1 that serves
 * made-up pages and behaves the way the notes say the portal might.
 *
 * Its signed-in behaviour is an ASSUMPTION used to exercise the client, not a
 * description of the real portal.
 */
const http = require('node:http');
const { FAKE_EMAIL, FAKE_PASSWORD, loginPage, placeholderSignedInPage } = require('../fixtures/loginPages');
const {
  profilePage, semesterDashboardPage, attendancePage, internalAssessmentPage, continuousAssessmentPage,
} = require('../fixtures/signedInPages');

/**
 * @param {object} [options]
 * @param {'rerender'|'redirect-home'|'redirect-signin'|'forbidden'} [options.onFailure]
 * @param {string} [options.page] HTML to serve as the sign-in page.
 */
async function startFakePortal({ onFailure = 'rerender', page = loginPage() } = {}) {
  const requests = [];
  let counter = 0;
  const authed = new Set();

  const server = http.createServer((req, res) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => {
      const body = Buffer.concat(chunks).toString('utf8');
      const cookie = req.headers.cookie || '';
      requests.push({ method: req.method, path: req.url, cookie, userAgent: req.headers['user-agent'], body });
      const html = (status, text, headers = {}) => {
        res.writeHead(status, { 'content-type': 'text/html; charset=UTF-8', 'cache-control': 'no-store', ...headers });
        res.end(text);
      };
      const freshCookie = () => `ci_session=anon${(counter += 1)}; Max-Age=7200; Path=/; HttpOnly`;
      const isAuthed = [...authed].some((id) => cookie.includes(`ci_session=${id}`));

      if (req.method === 'GET' && (req.url === '/' || req.url === '/signin')) return html(200, page, { 'set-cookie': freshCookie() });
      if (req.method === 'POST' && req.url === '/signin') {
        const form = new URLSearchParams(body);
        const hasSession = /ci_session=anon/.test(cookie);
        if (hasSession && form.get('email') === FAKE_EMAIL && form.get('password') === FAKE_PASSWORD) {
          const id = `auth${(counter += 1)}`;
          authed.add(id);
          return html(302, '', { location: '/after-login', 'set-cookie': `ci_session=${id}; Max-Age=7200; Path=/; HttpOnly` });
        }
        if (onFailure === 'redirect-home') return html(302, '', { location: '/' });
        if (onFailure === 'redirect-signin') return html(302, '', { location: '/signin' });
        if (onFailure === 'forbidden') return html(403, 'no');
        return html(200, loginPage({ error: 'Invalid login.' }), { 'set-cookie': freshCookie() });
      }
      if (req.method === 'GET' && req.url === '/after-login') return html(200, isAuthed ? placeholderSignedInPage : page);
      if (req.method === 'GET' && req.url === '/page-a') return html(200, isAuthed ? '<h1>Page A</h1>' : page);
      if (req.method === 'GET' && req.url === '/profile_info') return html(200, isAuthed ? profilePage() : page);
      if (req.method === 'GET' && req.url === '/semester_attenadance_dashboard') return html(200, isAuthed ? semesterDashboardPage() : page);
      const semesterPage = /^\/(semester_attenadance|internal_assessment_marks|continuous_assessment_marks)\/(101|102)$/.exec(req.url);
      if (req.method === 'GET' && semesterPage) {
        if (!isAuthed) return html(200, page);
        const second = semesterPage[2] === '102';
        const title = (what) => `Semester ${second ? 'II' : 'I'} ${what}`;
        if (semesterPage[1] === 'semester_attenadance') return html(200, attendancePage({ title: title('Attendance'), late: !second }));
        if (semesterPage[1] === 'internal_assessment_marks') return html(200, internalAssessmentPage({ title: title('Internal Assessment Marks Details') }));
        return html(200, continuousAssessmentPage({ title: title('Continuous Assessment Marks Details') }));
      }
      if (req.url === '/leave') return html(302, '', { location: 'http://other.invalid/x' });
      if (req.url === '/loop') return html(302, '', { location: '/loop' });
      if (req.url === '/limited') return html(429, 'slow down');
      if (req.url === '/down') return html(503, 'down');
      if (req.url === '/broken') return html(500, 'boom');
      return html(404, 'not found');
    });
  });

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  return {
    baseUrl,
    requests,
    /** Client options that point at this server and skip the politeness delay. */
    client: { baseUrl, minIntervalMs: 0 },
    close: () => new Promise((resolve) => { server.closeAllConnections(); server.close(resolve); }),
  };
}

module.exports = { startFakePortal };
