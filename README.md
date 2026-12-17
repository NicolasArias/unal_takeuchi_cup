# Copa Takeuchi

Website and standings tools for the UNAL Takeuchi Cup, a competitive programming contest organized by Buhos ICPC.

## Project Structure

- `front/`: React and Vite website.
- `front/src/pages/`: website pages, including the home page and standings.
- `front/public/seasons/`: generated season standings as JSON files and their index.
- `front/src/hooks/useSeasonStandings.js`: frontend loader that fetches season data without caching and refreshes it periodically.
- `scripts/<stage>/data.json`: contest list, point distribution, and participants for a season.
- `scripts/generate_standings.py`: division-aware standings generator for any season stage.

## Requirements

- Node.js `20.19+` or `22.12+` for the current Vite version.
- Python 3.10 or newer for the standings generator.

## Run The Website

```powershell
cd front
npm install
npm run dev
```

The development server prints the local URL. Other frontend commands are:

```powershell
npm run build
npm run lint
npm run preview
```

## Frontend Routes

The frontend uses clean paths such as `/unal_takeuchi_cup/about`. GitHub Pages serves the app from the repository subpath, so keep `front/public/404.html` in place to restore direct visits to nested routes. Older hash URLs such as `/unal_takeuchi_cup/#/about` are redirected to the matching clean path.

## Season Source Data

Each season is defined by a `data.json` file under `scripts/<stage>/`. This is the source data used by the standings generator:

```json
{
  "contests": ["abc479", "abc480"],
  "points": [25, 20, 17, 14, 12],
  "participants": [
    {
      "handle": "participant_handle",
      "division": 1
    }
  ]
}
```

- `contests`: AtCoder contest IDs to process, in stage order.
- `points`: points awarded by position within each division.
- `participants`: registered AtCoder handles and their division. Division `1` is advanced/intermediate and division `2` is beginner.

The generator uses this source file to create the season standings in `front/public/seasons/` and updates its `index.json`. Participants who do not submit in a processed contest receive `0` for that stage.

## Adding A New Season

To add a new season, create only one new folder under `scripts/`. The folder name must use this format:

```text
YYYY_I
YYYY_II
YYYY_III
```

For example, to add the first season of 2027:

```text
scripts/2027_I/data.json
```

The `data.json` file must contain the contest IDs, point distribution, and participants for that season. Copy the structure of `scripts/2026_II/data.json` and update its values.

No workflow or frontend registry change is required. The standings generator automatically finds the latest valid season folder, creates the corresponding JSON in `front/public/seasons/`, and refreshes the index used by the frontend.

## Generate Season Standings

From the repository root, run:

```powershell
python scripts/generate_standings.py
```

The optional stage argument selects `scripts/<stage>/data.json`. When omitted, the generator automatically selects the latest season folder containing `data.json`. It fetches each AtCoder contest's public start time and results, and writes:

To generate a specific season, pass its stage explicitly:

```powershell
python scripts/generate_standings.py 2026_II
```

```text
front/public/seasons/Season_2026_II.json
```

Its behavior is division-aware:

- Rankings and points are calculated separately for each division.
- The point list in `data.json` is applied from first place within each division.
- Participants absent from a contest result receive `0` for that stage.
- Future contests are skipped.
- Unavailable contests are reported and skipped so the remaining results can still be generated.

After generating a new season manually, run the frontend lint and build commands.

## Scheduled Standings Updates

The [cron-job.org](https://cron-job.org/) job triggers `.github/workflows/update_season_standings.yml` using the `workflow_dispatch` event. The configured cron expression, `*/10 7-9 * * */6`, runs every 10 minutes during hours 07:00 through 09:59 on the configured day interval. The generator finds the latest season folder containing `data.json`, generates its standings, and commits only changed output.

The workflow can also be started manually from the repository's **Actions** tab. It commits and pushes the matching `Season_<stage>.json` and season index only when the generated standings change. The deployed site fetches those static JSON files without using the browser cache and refreshes the results every minute.

## Updating Participants

Edit the relevant season's `scripts/<stage>/data.json`:

- Add contest IDs to `contests` in chronological order.
- Update `points` to change the per-division distribution.
- Add or remove participants with their AtCoder `handle` and `division` (`1` or `2`).

Re-run the generator with that stage after changing this file.
