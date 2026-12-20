# SimPath: Explore Your Interests. Experience Your Future. Find Your Path.

SimPath is a career exploration web app. Users create an account, take a light personality exploration, try career questionnaires, experience a simplified Day in the Life with a simulated clock, read a personal report card, and browse universities and institutes.

## Quick start (VS Code)

1. Install **Node.js 18.18 or newer** (https://nodejs.org).
2. Unzip the project and open the `simpath` folder in VS Code.
3. In the VS Code terminal run:
   ```bash
   npm install
   cp .env.example .env        # Windows: copy .env.example .env
   npm start
   ```
4. Open http://localhost:3000 in your browser.
5. Run the automated tests with `npm test`.

## Project structure

| Path | Purpose |
| --- | --- |
| `server.js` | Express app: authentication, Discover Yourself and career APIs, security headers, rate limits |
| `db.js` | SQLite schema and seeding (personality questions, the 10 career question banks) |
| `lib/extra.js` | Day in the Life engine, uploads, reviews, reports, institutions, preferences |
| `data/personality.js` | The 15 Discover Yourself questions and informal exploration dimensions |
| `data/careers.js` | The 10 career question banks (12 MCQs + 3 open questions each) |
| `data/ditl.js` | Day in the Life scenarios, schedules and setup choices (fictional) |
| `data/institutions.js` | Starter list of Pakistani and international institutions (unverified) |
| `public/` | Frontend: `index.html`, `css/style.css`, `js/app.js` (single-page app, no build step) |
| `lib/avatars.js`, `lib/achievements.js` | Explorer avatars, artwork composer, achievements and next activity (mounted from `lib/extra.js`) |
| `tools/generate-avatars.js` | Optional generator for the SVG artwork |
| `tests/` | Automated tests for API, question banks, and the Day in the Life flow |
| `storage/` | Created automatically: the SQLite database and private uploads |

## Connecting your own database

The app uses SQLite by default, so nothing else is needed. To use a database file you already have, set `DB_PATH` in `.env` to its location. The schema is created with `CREATE TABLE IF NOT EXISTS`, so existing tables are not dropped.

If your database already contains the question banks, check that the table and column names match `db.js`. If they differ, map them in `db.js` rather than changing your data. Keep answer keys on the server only, as they are now.

## Environment variables

See `.env.example`. Only placeholders are included. Never commit a real `.env`.

| Variable | Meaning |
| --- | --- |
| `PORT` | Port to run on (default 3000) |
| `DB_PATH` | SQLite file location |
| `SESSION_DAYS` | How long a login lasts |
| `NODE_ENV` | Set to `production` behind HTTPS so cookies are marked Secure |

## Features implemented

- Account creation, login, logout, bcrypt password hashing, HttpOnly sessions, rate-limited auth.
- Discover Yourself: 15 questions, one at a time, saving answers, submit only when complete, summary with careful wording.
- Career simulations: 10 simulations in 8 cards (Engineer and Painting & Sketching open a selection screen). Each has 12 MCQs and 3 open questions. Answers are saved and restored after refresh.
- Day in the Life for all 10 careers: a simulated clock that moves only when you advance, timed task notifications, feedback on each choice, setup choices (business and start time, lawyer type, teaching level and subject, game path, painting theme, sketching subject), and an end-of-day review.
- Painting and Sketching: optional private image upload (PNG, JPG or WEBP, up to 5 MB, checked by file signature), preview, replace and remove.
- Report card: overview, personality summary, career summaries, skills (shown in choices versus areas to explore), saved written responses, suggestions, next steps and disclaimer. You can save snapshots.
- Universities: national and international lists filtered by career, with notes on how many matches exist and a reminder to confirm details. Preferences are optional and can be skipped.

## New: My Explorer, achievements and Career Passport

- **My Explorer** (`#/avatar`, menu item "My Explorer"): choose one of four original chibi characters (Mira, Hana, Kai, Ren), a background (Lavender, Sky Blue, Peach, Mint), a frame (None, Stars, Clouds, Flowers), an accessory (None, Glasses, Headphones, Star hair clip) and a name (1-20 characters). Press **Save Explorer** to store it. It is optional and every character is open to every user.
- **Theme suggestion**: after Discover Yourself, "Your Explorer is ready!" offers an optional theme taken from the existing result (Analytical: Sky Blue + Stars, Helping: Peach + Flowers, Creative: Lavender + Stars, Practical: Mint + Clouds). It never picks a character and never overwrites a saved avatar.
- **Dashboard**: Explorer, personality summary, progress counts, a recommended next activity (from real progress), achievements and a Career Passport link, above all the original dashboard content.
- **Achievements** (calculated from existing records, completed activities only): First Insight, Career Explorer, Experience Seeker, Reflective Thinker, Multi-Path Explorer (three distinct careers). No coins, shop or leaderboard.
- **Career Passport** (`#/report`, also `#/passport`): the existing report plus Explorer, achievements, completed activities and saved reflections. **Print / Save as PDF** uses `window.print()` with a print stylesheet.
- No AI key is needed for any of this. `lib/ai.js` is unchanged.
- Artwork is local SVG in `public/assets/avatars` and `public/assets/frames`. `node tools/generate-avatars.js` regenerates it (optional).

New API: `GET/PUT /api/avatar`, `GET /api/avatar-art/:id.svg`, `GET /api/achievements`, `POST /api/achievements/seen`, `GET /api/next-activity`. See `IMPLEMENTATION_REPORT.md`.

## Features that need external services (not configured)

- **AI feedback on open-ended answers** needs an AI API key. Without one, the report shows your saved answers with a word count and says AI feedback is not configured. No fake AI analysis is shown. To add it, put the key in `.env` on the server and call the model from `lib/extra.js`. Never place keys in frontend code.
- **Live university information** (current programs, fees, eligibility, scholarships, deadlines) needs verification against official websites or an approved data source. The starter list in `data/institutions.js` contains names and general websites only. Its `verified` flag is `0` for every entry. Check each entry, then update the data and set `verified` to `1` with the date.
- **Email verification and password reset** are not included.

## Important content notes

- Day in the Life scenarios are fictional and educational. They are not medical, legal, engineering or financial advice. Medical scenarios point urgent symptoms to professional care.
- Ethical Hacking content covers only legal, authorised, defensive security.
- Discover Yourself is an informal exploration, not a psychological assessment.

## Deployment (brief)

1. Set `NODE_ENV=production`, a real `PORT`, and a persistent `DB_PATH` on your host.
2. Serve the app over HTTPS, for example behind Nginx, Caddy, or your platform's proxy. Secure cookies depend on HTTPS.
3. Run `npm install --omit=dev` then `npm start`. Keep the `storage/` folder on a persistent disk and back it up. It holds user data and uploads.
4. Keep uploads private. They are served only through the authenticated `/api/uploads/:id` route.

## Tests

`npm test` runs 44 tests (22 original, 22 for avatars and achievements). The original coverage: covering registration and login, protected routes, all 15 Discover Yourself questions, the 10 question banks (counts and answer-key hiding), saving and restoring answers, Day in the Life unlocking and timing, feedback, upload validation and owner-only access, review gating, reports, institution filtering, and preference validation.
