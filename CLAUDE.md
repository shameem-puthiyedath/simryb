# SimRYB website

Static website (plain HTML, CSS, JS, no build step) about power system protection and control. Hosted on Cloudflare, deployed automatically from the `main` branch of this repository. Domain: simryb.com.

## Structure
- `index.html`: home page. Lessons are grouped by what protection does: 1 · Measure (CT, VT), 2 · Decide (relays), 3 · Act (control schemes), then a Calculators section (`/#tools`). Each card gives the question the page answers and what is inside.
- `lessons/*.html`: one file per lesson
- `tools/*.html`: one file per calculator, listed in the Calculators section of `index.html` (`/#tools`)
- `labs/*.html`: interactive simulators (such as the protection scheme simulator), listed under the step they belong to
- `style.css`, `site.js`: shared styling, and the header, footer and site name (the name is set only in `site.js`)
- `sitemap.xml`, `robots.txt`, favicon and logo files at the top level
- `.github/search-console/`: Search Console automation (sitemap submit, index status, weekly report), run by `.github/workflows/search-console.yml`. `.assetsignore` keeps `.github` off the live site.

## Rules
- Never commit straight to `main`. Work on a branch and open a pull request for me to review.
- No "Day 1 / Day 2" labels and no "coming soon" placeholders.
- Every page needs a unique `<title>`, a meta description, a canonical link using the clean address (`https://simryb.com/lessons/page-name`, no `.html`), and the favicon links used by the existing pages.
- Adding a lesson or tool means three edits: the new file in `lessons/`, `tools/` or `labs/`, a card in `index.html`, and a `<url>` in `sitemap.xml`.
- Internal links use clean root-relative addresses (`/lessons/page-name`, `/tools/page-name`, `/labs/page-name`, `/`), never `.html`.
- Use the CSS variables in `style.css` (they handle dark mode). Respect `prefers-reduced-motion` for animations.
- Keep pages self-contained and light: no frameworks, no external scripts.
- The old schematic simulator was removed because its symbols were not standard. Its replacement is `labs/protection-schemes.html`: DC schemes drawn with IEC 60617-style symbols, contacts shown in their normal state, reference designations (−Q1, −F1, −K86) plus ANSI device numbers.

## Technical content
- IDMT formula (IEC 60255): t = TMS × k / ((I/Is)^α − 1). SI 0.14/0.02, VI 13.5/1, EI 80/2, LTI 120/1.
- State the limits of simplified models in a short "Limits of this model" box. Do not add disclaimers such as "learning material only" or notes telling the reader to check manufacturer data, utility rules or site procedures.
- Safety points must stay prominent, for example never open a live CT secondary.
- I review all engineering content before merging. Flag anything you are unsure about instead of guessing.
