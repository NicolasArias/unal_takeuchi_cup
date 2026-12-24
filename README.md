# Copa Takeuchi

Website and standings tools for the UNAL Takeuchi Cup, a competitive programming contest organized by Buhos ICPC.

## Project Structure

- `front/`: React and Vite website.
- `front/src/pages/`: website pages, including the home page and standings.
- `front/public/seasons/`: generated cup-points standings as JSON files and their index.
- `front/public/detailed-seasons/`: generated per-contest performance standings, including solved and upsolved problems.
- `front/public/videos/`: generated indexes containing only approved explanations available during the season.
- `front/src/hooks/useSeasonStandings.js`: frontend loader that fetches season data without caching and refreshes it periodically.
- `scripts/<stage>/data.json`: contest list, point distribution, and participants for a season.
- `scripts/generate_standings.py`: division-aware standings generator for any season stage.
- `scripts/atcoder_upsolving.py`: shared AtCoder client and accepted-submission utilities used by the generator.

## Requirements

- Node.js `20.19+` or `22.12+` for the current Vite version.
- Python 3.10 or newer for the standings generator.
- Python packages listed in `scripts/requirements.txt` for AtCoder requests and HTML parsing.

## Set Up The Python Scripts

From the repository root, create and activate an isolated virtual environment, then install the script dependencies:

```sh
python3 -m venv .venv
source .venv/bin/activate
python3 -m pip install --upgrade pip
python3 -m pip install -r scripts/requirements.txt
```

Run Python scripts while the virtual environment is active, for example:

```sh
python3 scripts/generate_standings.py
python3 scripts/consume_participants.py
```

Reactivate the environment in later terminal sessions with `source .venv/bin/activate`.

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
  "endDate": "2027-02-14T23:59:00-05:00",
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
- `endDate`: timezone-aware ISO 8601 date-time when the season ends and registration closes. Set it for active seasons; it may be omitted for archived seasons.
- `points`: points awarded by position within each division.
- `participants`: registered AtCoder handles and their division. Division `1` is advanced/intermediate and division `2` is beginner.

The generator uses this source file to create the cup-points standings in `front/public/seasons/` and updates its `index.json`. Summary files remain arrays of participant rows for compatibility. The detailed file with the same name in `front/public/detailed-seasons/` includes `tournamentEndDate`. Participants who do not have contest activity receive `0` cup points for that stage.

Season data may also contain a `videos` list. Run `python scripts/process_participants.py` to refresh participants and import rows from `scripts/2026_III/videos.csv`. The form export can contain contact information, so CSV files remain ignored by Git. Video approval is stored in the season `data.json`: existing approval is retained by YouTube video ID, while new submissions default to `approved: false`; organizers should set it to `true` after review. The generator publishes approved videos only when the participant has an accepted solution for that problem, and adds a 10% official-contest or 25% upsolving performance bonus (at most once per participant and problem). Videos stop appearing after the configured `endDate`; their earned performance bonus remains in the standings.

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

No workflow or frontend registry change is required. The standings generator automatically finds the latest valid season folder, creates the summary and detailed JSON files, and refreshes the summary index used by the frontend.

## Generate Season Standings

From the repository root, run:

```powershell
python -m pip install -r scripts/requirements.txt
python scripts/generate_standings.py
```

The generator uses `ATCODER_COOKIE` for provisional standings. Set it in the environment or in `scripts/.env`; never commit the cookie.

The optional stage argument selects `scripts/<stage>/data.json`. When omitted, the generator automatically selects the latest season folder containing `data.json`. It reads contest metadata, official or provisional standings, problem scores, and accepted submissions as each contest becomes eligible, then writes:

To generate a specific season, pass its stage explicitly:

```powershell
python scripts/generate_standings.py 2026_II
```

```text
front/public/seasons/Season_2026_II.json
front/public/detailed-seasons/Season_2026_II.json
```

The detailed file contains a generation timestamp, the season's `tournamentEndDate`, the `cupPointsByRank` award schedule, the season's `upsolvingBonus` percentage, the `upsolvingCutoff` when all contest dates are known, contest metadata, a per-stage problem catalogue (identifier, index, name, and official score), approved video details, and independent division rankings. Each solved problem has an `upsolved` boolean indicating whether it was solved after the contest. Participant performance points are the sum of official problem scores and eligible upsolving and video bonuses; the `cupPoints` field is assigned by the participant's final position in each division. Each season's `data.json` configures the upsolving bonus percentage; the generator applies it to AtCoder scores and rounds to the nearest integer. Performance ties use official AtCoder rank when available; if both participants lack a rank, the earlier first-accepted submission time for the last problem they solved wins.

The participant profile page at `/:season/participants/:participant` derives tournament statistics, score history, and estimated rank changes from detailed season data. For seasons with only summary standings, it shows the available overall rank and cup points by round instead.

The generator does not fetch standings or submissions for contests that have not started. It uses provisional AtCoder standings while a contest is running or when official results are not yet published. Once official results are available, it scans accepted submissions and includes post-contest solves through one week after the final configured contest ends.
Contest metadata missing from AtCoder Problems is retrieved from the AtCoder contest page when available. Contests not yet published by AtCoder remain as unannounced entries in the detailed output and are skipped in summary scoring until announced.

Summary and detailed standings are division-aware:

- Rankings and points are calculated separately for each division.
- The point list in `data.json` is applied from first place within each division.
- Women's division rankings are generated when the participant data includes the `woman` field.
- Participants without contest activity remain in the output with `0` cup points.

After generating a new season manually, run the frontend lint and build commands.

## Scheduled Standings Updates

The [cron-job.org](https://cron-job.org/) job triggers `.github/workflows/update_season_standings.yml` using the `workflow_dispatch` event. The configured cron expression, `*/10 7-9 * * */6`, runs every 10 minutes during hours 07:00 through 09:59 on the configured day interval. The generator finds the latest season folder containing `data.json`, generates its standings, and commits only changed output.

The workflow can also be started manually from the repository's **Actions** tab. It installs `scripts/requirements.txt`, then commits and pushes both matching `Season_<stage>.json` outputs and the season index only when the generated standings change. The deployed site fetches the summary JSON files without using the browser cache and refreshes the results every minute.

## Updating Participants

Edit the relevant season's `scripts/<stage>/data.json`:

- Add contest IDs to `contests` in chronological order.
- Update `points` to change the per-division distribution.
- Add or remove participants with their AtCoder `handle` and `division` (`1` or `2`).

Re-run the generator with that stage after changing this file.
