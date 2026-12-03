# ststephens-scraper

[![licence: PolyForm Strict 1.0.0](https://img.shields.io/badge/licence-PolyForm%20Strict%201.0.0-blue)](LICENSE)

A scraper that reads a student's **own** records from the
[St. Stephen's College](https://www.ststephens.edu) student
portal, with their own credentials, and returns them as plain JSON.

It is part of [Better University](https://github.com/Nawaab-Labs/university-social-apps)'s plan to support more
colleges.

**Portal:** the [student login](https://apf.ststephens.edu)
on the [St. Stephen's College site](https://www.ststephens.edu).

> **Status: early draft.** Signing in, the profile, the semester list, attendance
> and internal and continuous assessment marks work. Timetable, calendar and
> exam results have no page found yet. This project only reads pages that have been
> recorded from the real portal and does not guess at markup it has not seen.
> See [Status](#status).

## Status

| Piece | State |
| --- | --- |
| Public sign-in page: fields, cookies, bot checks | **Observed** (read-only, no sign-in). Notes in [docs/portal-notes.md](docs/portal-notes.md). |
| Sign-in module (`createSession`) | **Built, partly assumed.** The form handling is checked against the real public page. A successful sign-in has been seen once (it lands on `/home`, a tile dashboard); what a *failed* one looks like is still **assumed** (see `src/loginResponse.js`). It fails closed on anything unexpected. |
| Command line tool `ststephens-scrape` | **Built**: `check`, `login`, `scrape`. |
| `dashboard` reader: profile (name, date of birth, programme, email, mobile, college id, enrollment and roll numbers, parents' names) and the list of semesters | **Built from real pages** (one student's), with parsers in `src/parse/`. |
| `academics` reader: attendance (per paper and month, with totals and the pre and post exemption percentages) and internal and continuous assessment marks, for every semester | **Built from real pages** (one student's, four semesters), with parsers in `src/parse/`. |
| `timetable`, `calendar`, `academic_history` readers | **Not built, and no page found.** The signed-in home has no timetable, college calendar or results tile for the account tried. They stay placeholders that throw `reader_not_implemented`. |
| JSON Schemas in [schema/](schema/) | `dashboard` and `academics` are **observed**. The other three are **drafts**, guesses until checked against real pages. `schema_version` is `0` until then. |
| Tests | Unit tests against made-up pages and a local fake portal. None contacts the real portal. |

### What the portal's sign-in is

An email address and a password, in a plain form. No security code, captcha or
second factor was seen on the public page, and the page does not react to the
browser or user agent, so the sign-in needs no Chrome or Playwright: it is
plain HTTPS with an in-memory cookie jar. The details, and everything still
unknown, are in [docs/portal-notes.md](docs/portal-notes.md).

## Install and run

You need Node.js 22 or newer. Nothing is published to npm yet, so run it from a
checkout:

```bash
git clone https://github.com/nawaab-code/StStephens-scraper.git
cd StStephens-scraper
npm ci
npm test
```

Check that the public sign-in page still looks as expected (sends no
credentials):

```bash
node bin/ststephens-scrape.js check
```

Test your own credentials. They are read from **stdin as JSON** or, in a
terminal, from a prompt (the password is not shown). They are never taken from
arguments or the environment, and nothing is saved:

```bash
node bin/ststephens-scrape.js login
```

If you keep your own sign-in in a git-ignored `.env` (copy
[.env.example](.env.example)), you can pipe it in without the tool reading the
file itself:

```bash
set -a; . ./.env; set +a
printf '{"email":"%s","password":"%s"}' "$STSTEPHENS_EMAIL" "$STSTEPHENS_PASSWORD" | node bin/ststephens-scrape.js login
```

`scrape` signs in and reads every data set. The ones without a reader yet report
`reader_not_implemented`, and the run then exits with code 7.

Exit codes: `0` ok, `1` failed, `2` usage, `3` wrong email or password, `4`
sign-in asks for more than email and password, `5` portal unreachable or
limiting requests, `6` portal changed, `7` reader not implemented.

### As a library

```js
const { createSession } = require('./src');

const session = await createSession({ credentials: { email, password } });
const page = await session.get('/some/path'); // same origin only
session.close();
```

The password is used for one `POST` and is not kept. The session only talks to
`https://apf.ststephens.edu`; a redirect to anywhere else is refused.

## Goals

- Log in the way a student does, with their own credentials, and read what that
  student can already see in the portal.
- Return typed JSON that matches published schemas, so an app does not need to
  know how the portal is laid out.
- Keep the output shape consistent across Better University's scrapers
  (dashboard, attendance and marks, timetable, calendar of events, academic
  history), so one app can support every college with the same models. Where
  this portal's data differs, the schema says so.
- Run the same way for every student: on their own computer, from a terminal or
  inside the Better University desktop app.

## Not goals

- Reading anyone's records but your own. No scraping other students, staff or
  public directories.
- Storing credentials, cookies or any student data. Results go to the caller;
  nothing is kept.

## Layout

```text
src/       sign-in, HTTP client, readers (placeholders) and the public API
schema/    draft JSON Schemas for each data set
test/      unit tests, made-up fixtures and a local fake portal
bin/       the command line tool
tools/     capture-portal-page.js, for recording signed-in pages (see below)
docs/      portal-notes.md: what is known about the portal
```

## Building the readers

The next step needs a signed-in recording of each page. If you are the student
whose account it is, run this **on your own machine**:

```bash
node tools/capture-portal-page.js --out ~/ststephens-captures
```

It signs in, saves the page the sign-in lands on, and lists the links on it.
Name more pages with `--path /some/page` (it skips sign-out, password, payment
and booking pages on purpose). [docs/portal-notes.md](docs/portal-notes.md)
lists the pages the signed-in home links to. The saved pages contain **your own
real data**: the tool writes outside this repository, refuses to write inside
it, and what it saves must never be committed or pasted anywhere public. A
reader is then written from the page's *shape*, with a fixture made up by hand.

## Privacy

This repository is public. Never commit a real roll number, registration number,
email address or password, cookie, session file, captured portal page, screenshot of a
portal page, or any other student data. Test fixtures must be made-up or fully
anonymised. `.gitignore` blocks the common capture and credential files (including
`.env`), but it is a safety net and not a substitute for checking what you commit.

To report a security problem, use
[GitHub's private vulnerability reporting](https://github.com/nawaab-code/StStephens-scraper/security/advisories/new)
rather than a public issue.

## Related

- [Better University](https://github.com/Nawaab-Labs/university-social-apps), the app that will use it

## Licence

[PolyForm Strict 1.0.0](LICENSE). It allows
noncommercial use but not redistribution or changes; read the licence for the
exact terms. Copyright Nawaab Labs.

St. Stephen's College is not affiliated with this project.
