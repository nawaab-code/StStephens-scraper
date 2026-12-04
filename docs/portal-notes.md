# Portal notes: the public login page

Facts about the **public** sign-in page at <https://apf.ststephens.edu>, read
on 2026-12-03 without signing in. Nothing here comes from a signed-in session,
and nothing here is personal data. If the portal changes, this file is the
first thing to update.

## What was and was not done

- Read with plain `GET` requests: the home page, `/signin` (a `GET`), the two
  scripts the page loads from the college's own host, and `/robots.txt`.
- **No credentials of any kind were sent**, not even made-up ones. The
  sign-in form was never submitted, so everything about what happens *after* a
  submit is unknown. See [What is not known](#what-is-not-known).
- The one place this file says "assumed" is where the scraper's login code has
  to make a choice that only a real sign-in can confirm.

## The page

| | |
| --- | --- |
| Title | `Home \| ST. STEPHEN'S ACADEMIC-ONE PORTAL` |
| Heading | "Welcome to St. Stephen's Academic Management Portal (for junior members)" |
| Server | Apache, HTTP/1.1, TLS. `http://` answers `302` to `https://apf.ststephens.edu/`. |
| Stack | A PHP application whose session cookie is called `ci_session`. This is the default name used by the CodeIgniter framework, so that is the likely stack. |
| Caching | `Cache-Control: no-store, no-cache, must-revalidate` on every page. |
| Notices | The home page carries college announcements (fee bill dates, an IT help contact). They change; the scraper must not depend on them. |

## The sign-in form

One visible form, `id="login"`, `name="login"`:

```html
<form method="post" name="login" id="login" action="https://apf.ststephens.edu/signin">
  <input type="email"    name="email"    value="">
  <input type="password" name="password" value="">
  <input type="checkbox" name="remember">
  <button type="submit">Sign In</button>
</form>
```

- **Credential: an email address and a password.** The label says "Email". It
  is not a roll number or a date of birth. A comment in the page source says
  students sign in with the credentials they used on the college's admission
  portal, so the email is whatever the student registered there.
- Method `POST`, content type `application/x-www-form-urlencoded` (the form has
  no `enctype`), action `/signin` on the same host.
- Fields: `email`, `password`, and an optional `remember` checkbox ("Remember
  me", unchecked by default). The scraper never ticks it.
- Above the email field there is an empty `<div class="text-center text-danger">`.
  It is almost certainly where a sign-in error message is rendered.
- **No hidden inputs and no CSRF token** in the form.
- **No security code, captcha, OTP or second factor** on the form. The form has
  no JavaScript handler: it is a plain browser form post.
- Links: "Forgot Password?" goes to `/forgot_pwd`. The scraper never visits it.
- `GET /signin` returns the same page as `/` (HTTP 200), so the form can be
  fetched from either.

### A hidden registration form

The same page contains a second form, `name="register"`, posting to
`/registerusertt`, inside a container with the `hide` class (so it is not
visible). It has five text fields and two password fields. There is a
`register.js` that talks about a captcha, but none of the page's forms has a
captcha field, so that script appears to be left over. The scraper ignores this
form. When it picks the sign-in form it must not pick this one: the
registration form has two password inputs and a different action.

### Commented-out content

The page source holds HTML comments with older announcements, including a
hidden "maintenance mode" heading and instructions for new students. A parser
must strip comments before looking for forms, or it may read a commented-out
form as real.

## Scripts and third parties

Loaded by the home page:

| Script | What it does |
| --- | --- |
| `jquery.min.js`, `bootstrap.min.js` (college host) | Standard libraries. |
| `home.js` (college host, 186 bytes) | Sets a minimum height on two layout elements. Nothing to do with sign-in. |
| `register.js` (college host) | AJAX helpers for a captcha endpoint under `/assets/captcha/`, used by a registration form that is not on the page. Never called by the sign-in form. |
| Google Tag Manager / Analytics (`gtag.js`, two measurement ids) | Analytics. Also Google Fonts for typefaces. |

There is no bot-detection script, no fingerprinting library and no challenge
page (no Cloudflare or reCAPTCHA markup) on the public page.

## Cookies

- Every response, including a `404`, sets `ci_session`: `HttpOnly; Secure;
  SameSite=None; Path=/; Max-Age=7200` (two hours). The value is a fresh
  opaque id each time.
- No other cookie is set by the public page. (Analytics cookies are set by
  Google's scripts in a browser, not by the college's server.)
- Because a session cookie is issued before sign-in, a client must keep the
  cookies it receives from the first `GET` and send them back with the sign-in
  `POST`. Whether the id changes on a successful sign-in (a "session
  fixation" defence) is not known; the scraper takes the newest cookie either
  way.

## How the page reacts to automated or non-Chrome clients

Plain `GET /` was tried with five `User-Agent` values: `curl/8`,
`python-requests/2.32`, `HeadlessChrome`, a desktop Chrome string and a
desktop Firefox string. **All five got the same `200` and the same 17,302
bytes.** The public page does not look at the user agent and no script on it
checks `navigator.webdriver` or similar.

This was a handful of single requests, not a stress test, and it says nothing
about how the server treats the sign-in `POST` or pages behind it. A firewall
in front of the portal could still refuse an address that sends many requests,
so the scraper paces its requests and treats a refused connection as
"back off", not "retry now".

Consequences for the scraper:

- A real browser is **not needed for the sign-in page**. A plain HTTPS client
  with a cookie jar can fetch the form and post it, so this scraper does not
  need Chrome or Playwright to log in.
- It identifies itself honestly in its `User-Agent`
  (`ststephens-scraper/<version> (+repository url)`) rather than pretending
  to be a browser.
- Pages behind the login may need JavaScript. That is unknown until someone
  signs in. If they do, the session layer can be swapped for a browser
  without changing the public API.

## Observed once the student ran the capture tool (2026-12-03)

The account owner signed in on their own machine with
`tools/capture-portal-page.js`. Only structure is recorded here; no personal
data.

- **A successful sign-in ends on `/home`** with HTTP 200 and a page that has no
  sign-in form. This matches the rule in `src/loginResponse.js` for success.
  (How a *failed* sign-in looks is still not seen.)
- `/home` is a dashboard of image tiles ("Online Academic Portal Dashboard",
  "Access List"). The tiles are links wrapped around images with no text, so
  their meaning comes from the image file name, for example `attendance.png`.
  Pages the tiles point to (paths only, none of them read yet): `/profile_info`
  (profile), `/profile/edit`, `/profile/calendar`, `/semester_attenadance_dashboard`
  and `/attendance@stku` and `/application` (attendance tiles), `/paper`,
  `/profile/viewfiles` (exam notice icon), `/elective_new_education`,
  `/cluster_paper_new_education`, `/certificate`, `/newscirculars`,
  `/avnoticeboard`, `/download-center`, plus fee, residence, booking, yearbook
  and similar pages that are not academic records.
- Some tile paths contain an opaque id derived from the student (for example a
  fee-bill link). The scraper must take such links from the page, never build
  them.
- **A sign-out link exists: `/profile/logout`.** It has not been opened.
- There is **no timetable tile**, and no tile labelled marks or results. Marks
  may be behind the attendance pages or a form on the home page that posts to
  `/internal_marks_confirmation`; that is unconfirmed.
- The home page also holds three small forms that post to `/download_admitcard`,
  `/internal_marks_confirmation` and a separate host (`efile.ststephens.edu`).
  The scraper must not submit any form it has not been asked to.

### Pages read so far (structure only)

| Path | Result |
| --- | --- |
| `/profile_info` | **Profile.** Ten label and value pairs, each a `div.alert-info` (label) followed by a `div.alert-success` (value): Name, DOB (`YYYY-MM-DD`), Programme, Email, Mobile, CollegeID, Enrollment No., Roll No., Father's Name, Mother's Name. Parser: `src/parse/profile.js`. |
| `/semester_attenadance_dashboard` | **Semester list.** One `h3.panel-title` per semester ("Semester 1" and so on) with three buttons: `/semester_attenadance/<id>` (attendance), `/internal_assessment_marks/<id>` and `/continuous_assessment_marks/<id>`. The `<id>` is a small number the portal assigns per semester, the same in all three links. Parser: `src/parse/semesters.js`. The path really is spelled `attenadance`. |
| `/semester_attenadance/<id>` | **Attendance for one semester.** Heading "Semester I Attendance" (roman numeral), a block of the student's own details (not read), then one table. Columns: Paper Name, Year (an academic year such as `2025-2026`), Month, then LD, LA, LA % (lectures delivered, attended, percentage), TH, TA, TA % (tutorials), PH, PA, PA % (practicals), and in some semesters LJL, LJT, LJP (late joining). One row per paper and month, with the paper name repeated on each row and blank cells where a kind of class does not apply. Then a "Total" row (first cell spans three columns) and two summary rows, "Pre Exemption Semester N %" and "Post Exemption Semester N %", each holding the held sum, the attended sum (the formula text names EXM, EXECA and EXSP, the medical, ECA and sports exemptions) and "Total: x %". A semester that has just begun has only the total and summary rows, with blank percentages. Parser: `src/parse/attendance.js`. |
| `/internal_assessment_marks/<id>` | **Internal assessment marks.** A two-row header: Class Test, Assignment, Attendance and IA, each a Max Marks and Marks Obtained pair. One row per paper: the name and eight numbers. Values are integers or decimals. Parser: `src/parse/assessment.js`. A semester with nothing yet has a table with no rows. |
| `/continuous_assessment_marks/<id>` | **Continuous assessment marks.** Tutorial Activities, Attendance and Continuous Assessment, each a pair. One row per paper: the name and six values. A component a paper does not use reads "Not Applicable" in both cells. A semester with nothing yet shows a single message cell. Parser: `src/parse/assessment.js`. |
| `/profile/calendar` | Not a college calendar: an order page for a society's photo calendar, closed. Nothing to read. |
| `/profile/viewfiles` | A table of old exam notices as PDF links (SR.NO, Name Of Document, Uploading Date & Time). Not student records. |
| `/newscirculars` | Notices list. The page is an empty table that a script fills by `POST`ing to `/newscirculars/list` and reading JSON (a server-side DataTables table). Not student records. |
| `/paper` | Redirected to `/home` for this account. |
| `/attendance@stku`, `/application`, `/elective_new_education` | `400`, `404`, `404` for this account (the tiles may be switched off or for other students). |

**No timetable page, no college calendar and no results or grades page has
been found.** The marks pages hold only internal and continuous assessment, not
exam results, so the `timetable`, `calendar` and `academic_history` readers stay
placeholders. They may exist behind a tile this account does not show.

The paper names on these pages come without a paper code, so a paper is
identified by its name.

## What is not known

Everything that needs a real sign-in to see:

- What a **wrong** password looks like: status code, redirect, error text, or
  whether repeated failures lock the account or add a captcha. (The scraper
  assumes a failure re-renders the login form or redirects back to it; see
  `src/loginResponse.js`.)
- Whether `ci_session` changes on a successful sign-in, and whether the
  response sets other cookies. (The landing page is known; see above.)
- What `/profile/logout` does exactly. The scraper does not call it; it just
  throws its cookies away when it finishes.
- Whether a signed-in account can hold more than one session, and what the idle
  timeout is (the cookie lifetime says two hours at most).
- Pages behind the login that this account does not show: timetable, college
  calendar, exam results. Their readers in `src/readers/` are placeholders and
  their schemas in `schema/` are drafts for exactly this reason. Only one
  student's pages have been seen, so a layout that depends on programme (for
  example the late-joining columns appearing only in some semesters) may have
  more variants.
- Whether any page behind the login needs JavaScript or loads data from a JSON
  endpoint. If so, that is a far better thing to read than HTML.
- Whether the same email can belong to a student and to someone else (an
  applicant or alumnus account), and what those accounts see.
