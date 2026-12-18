# Copilot instructions

## Project overview

Copa Takeuchi is a website and standings tool for the UNAL Takeuchi Cup, a competitive programming contest organized by Buhos ICPC. The site presents tournament information and AtCoder Beginner Contest standings for students at Universidad Nacional de Colombia.

## Repository structure

- `front/` contains the React 19 and Vite website.
- `front/src/pages/` contains route-level pages; `front/src/components/` contains reusable UI.
- `front/src/hooks/` contains data-loading and tournament countdown hooks.
- `front/src/utils/` contains shared standings transformations; `front/src/config/` contains tournament dates.
- `front/public/seasons/` contains static standings JSON and the index loaded by the website.
- `scripts/<season>/data.json` is the source configuration for a season: contests, points, and participants.
- `scripts/generate_standings.py` fetches AtCoder results and generates season JSON and its index. Treat generated files as outputs; update the season source and run the generator rather than editing standings by hand.
- `.github/workflows/` contains repository automation, including scheduled standings updates.

## Development and validation

Run frontend commands from `front/`:

- `npm run dev` starts the local development server.
- `npm run lint` checks JavaScript and JSX with ESLint.
- `npm run build` creates the production site.
- `npm run preview` serves the production build locally.

Run `python scripts/generate_standings.py [season]` from the repository root to generate standings. Omitting the season selects the latest valid season folder. The generator may use the `ATCODER_COOKIE` environment variable for provisional standings; never commit cookies, credentials, or other secrets.

After changing frontend code, run lint and build. After changing standings generation or season input, run the generator for the affected season and verify the resulting data and frontend build. Avoid changing unrelated generated season files.

## Coding practices

- Write code, identifiers, and code comments in English. Write user-visible interface text in Spanish.
- Follow existing React function-component and hooks patterns. Keep shared calculations in `front/src/utils/` and reusable interface elements in `front/src/components/`.
- Keep data-fetching and UI error/loading states explicit. Preserve the standings refresh behavior and use the existing `import.meta.env.BASE_URL` convention for public assets so GitHub Pages subpath hosting continues to work.
- Keep accessible names and semantic HTML for interactive controls; preserve responsive styling and the existing CSS organization.
- Preserve the standings data contract: the season index lists JSON filenames, and each season file contains participant rows with fields such as `username`, `division`, `totalPoints`, and `stages`. Women's standings use `woman` and `woman_stages` when present.
- Keep season source files under `scripts/` as the editable input. The generator ranks participants separately by division, awards points from the configured list, and writes the frontend data under `front/public/seasons/`.
- Match the repository's existing formatting and ESLint rules. Make focused changes and avoid introducing dependencies or unrelated changes.
