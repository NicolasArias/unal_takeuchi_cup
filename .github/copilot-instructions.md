# Copilot instructions

## Project overview

Copa Takeuchi is a website and standings tool for the UNAL Takeuchi Cup, a competitive programming contest organized by Buhos ICPC. The site presents tournament information and AtCoder Beginner Contest standings for students at Universidad Nacional de Colombia.

## Repository structure

- `front/` contains the React 19 and Vite website.
- `front/src/pages/` contains route-level pages; `front/src/components/` contains reusable UI.
- `front/src/hooks/` contains data-loading and tournament countdown hooks.
- `front/src/utils/` contains shared standings transformations; `front/src/config/` contains tournament dates.
- `front/public/seasons/` contains static standings JSON and the index loaded by the website.
- `front/public/detailed-seasons/` contains generated per-contest performance and solved-problem details.
- `scripts/<season>/data.json` is the source configuration for a season: contests, points, and participants.
- `scripts/generate_standings.py` generates summary cup-points standings and detailed per-contest standings.
- `scripts/utils/` contains reusable Python implementation modules; `scripts/tests/` contains the unittest suite and shared test support.
- `scripts/atcoder_upsolving.py` provides the shared AtCoder client, cookie loading, rate limiting, problem metadata, and accepted-submission utilities.
- `scripts/requirements.txt` lists the Python dependencies used by the AtCoder utility.
- Treat generated files as outputs; update the season source and run the generator rather than editing standings by hand.
- Never manually edit, patch, restore, reformat, or revert files under `front/public/seasons/` or `front/public/detailed-seasons/`. These directories, including `front/public/seasons/index.json`, are generated artifacts. Agents must update `scripts/<season>/data.json` or generator source code and run `python scripts/generate_standings.py [season]` to produce changed output. Do not edit generated timestamps or other generated fields by hand.
- `.github/workflows/` contains repository automation, including scheduled standings updates.

## Development and validation

Run frontend commands from `front/`:

- `npm run dev` starts the local development server.
- `npm run lint` checks JavaScript and JSX with ESLint.
- `npm run build` creates the production site.
- `npm run preview` serves the production build locally.

Run `python scripts/generate_standings.py [season]` from the repository root to generate standings. Install `scripts/requirements.txt` first. Omitting the season selects the latest valid season folder. The generator may use the `ATCODER_COOKIE` environment variable for provisional standings; never commit cookies, credentials, or other secrets.
Run the Python tests from `scripts/` with `python -m unittest discover`.

After changing frontend code, run lint and build. After changing standings generation or season input, run the generator for the affected season and verify the resulting data and frontend build. Avoid changing unrelated generated season files.

## Coding practices

- Write code, identifiers, and code comments in English. Write user-visible interface text in Spanish.
- Follow existing React function-component and hooks patterns. Keep shared calculations in `front/src/utils/` and reusable interface elements in `front/src/components/`.
- Keep each frontend source file at or below 400 lines. If a file exceeds this limit, refactor it into smaller, reusable components or modules.
- Keep each Python source and test file under `scripts/` at or below 400 lines. Split large generators, utilities, and test suites into focused modules; keep CLI entry points thin.
- Keep data-fetching and UI error/loading states explicit. Preserve the standings refresh behavior and use the existing `import.meta.env.BASE_URL` convention for public assets so GitHub Pages subpath hosting continues to work.
- Keep accessible names and semantic HTML for interactive controls; preserve responsive styling and the existing CSS organization.
- Preserve the summary standings data contract: the season index lists summary JSON filenames, and each summary file contains participant rows with fields such as `username`, `division`, `totalPoints`, and `stages`. Women's standings use `woman` and `woman_stages` when present.
- Keep season source files under `scripts/` as the editable input. Use provisional AtCoder standings while a contest is running or official results are unavailable; once official results are published, rank by adjusted performance and official AtCoder rank. Only accepted post-contest solutions through one week after the final configured contest earn the 20% bonus. Award configured cup points independently per division and write both output JSON files.
- Match the repository's existing formatting and ESLint rules. Make focused changes and avoid introducing dependencies or unrelated changes.
