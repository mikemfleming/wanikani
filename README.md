# Kanji Horizon

A single React view estimating when you will reach new WaniKani levels. The Vite scaffolding, GitHub Pages deployment, read-only API client, pagination, request pacing, and browser token storage remain in place.

## Development

Requires Node 24 or later and pnpm 11.

```sh
pnpm install
pnpm dev
pnpm test
pnpm build
```

Open http://localhost:3000. The browser only reads `public/progress.json` and renders the forecast. It does not call WaniKani, ask for a token, write snapshots, or use browser persistence. React state holds the loaded file only while displaying the page.

## Daily collection

The GitHub Actions workflow is the only snapshot writer:

1. Add a repository Actions secret named `WANIKANI_API_TOKEN` with your read-only token from https://www.wanikani.com/settings/personal_access_tokens. Leave write permissions unchecked.
2. Enable Actions and permit workflow writes to repository contents. Branch rules must allow snapshot commits.
3. Run **Daily kanji snapshot** manually once. It subsequently runs daily at 12:07 pm America/Chicago (Central time), automatically following daylight saving time. GitHub schedules can be delayed.
4. Enable Pages with GitHub Actions. A successful snapshot triggers the deployment workflow to rebuild from `main`.

The scheduled workflow runs on the default branch; the supplied deployment targets `main`. No dependencies are needed to run the daily script.

`public/progress.json` contains your numeric WaniKani user ID, daily level, passed-kanji count, lesson and review-answer counts (overall and by subject type), and per-level totals. It is committed and published with the website. Enable this workflow only if you are comfortable sharing these progress statistics. The API token remains an Actions secret and is never written into the JSON or frontend bundle.

Run locally with your read-only WaniKani token as the first argument.

```sh
npm run snapshot -- "<your-token>"
```

When you omit the argument, `npm run snapshot` reads `WANIKANI_API_TOKEN` from the environment.

`WANIKANI_PROGRESS_FILE` optionally overrides the output path, which defaults to `public/progress.json`. Use one writer per file. Invalid JSON and account mismatches fail without overwriting history. Writes use atomic rename. The published JSON is the sole source of displayed history.

## Calculation

Counts visible kanji assignments with `passed_at` set: kanji that have reached Guru at least once, including later stages and subsequent demotions. Vocabulary and radicals are excluded. Each level needs `ceil(0.9 × visible kanji on that level)` passes. The original baseline divides the outstanding thresholds by the increase in all passed kanji per day over up to 28 days.

The hybrid averages available estimates from current-level progress (with seven days of baseline pace as a prior), the last five fully observed level durations, and scheduled reviews. A newly observed level gets a 3.5-day startup allowance that decreases with time until its first pass. The schedule estimates when enough kanji can reach Guru, accounting for radical prerequisites, lesson pace, inactive review days and recent kanji answer errors. It uses approximate Apprentice intervals and assumes immediate lessons when lesson history is sparse. The displayed window uses the larger of 20% of the estimate, one day, or the disagreement between estimates. It has no calibrated probability. Later levels use historical durations and baseline pace.

New public snapshots also include per-item timing estimates, remaining review counts, lesson flags, a cumulative kanji incorrect-answer count and both next-level forecasts. Legacy snapshots use available signals only. A decrease in level or passed count resets history.

### Backtesting

Run `npm run backtest` or `npm run backtest -- path/to/progress.json --daily`. The replay uses the last snapshot of each Central day, passes only history through that day to each model, and scores against the first day the target level was observed. Use `--saved` to compare forecasts recorded at collection time instead of replaying today's code. Only paired predictions with observed outcomes are scored. MAE is mean absolute error in days, negative bias means early, and withinOne counts dates within one day. Daily predictions for the same level share one outcome.

## Source

- `src/main.jsx`, `src/style.css`: read-only forecast view.
- `src/forecast.js`: counts, snapshots, baseline forecast.
- `src/hybrid.js`, `scripts/backtest.mjs`: hybrid forecast and daily comparison.
- `src/api.js`, `src/storage.js`: API client and legacy storage utilities (not imported by the frontend).
- `scripts/snapshot.mjs`: daily collector.
- `.github/workflows/snapshot.yml`: daily scheduling.
- `.github/workflows/deploy.yml`: validation and Pages deployment.

Previous planner/cartoon modules remain unused; their views are removed from the app.

## Visual treatments

The default home URL retains the original design. Add a query parameter to preview alternate styles with the same snapshots and forecasting behavior:

- `?theme=tokyo`: Tokyo subway signage, numbered stations, orange route line, yellow dividers.
- `?theme=blog`: pastel block mosaic, dashed MF mark, blue links, bordered white panels.
- `?theme=anime`: illustrated twilight hero, indigo panels, coral and pastel chart accents, and an original lo-fi loop you can play from the header.

Unknown theme values use the default design. Theme selection lives only in the URL; it is not stored in the browser. Edit `src/themes.css` for the alternate styles, and `src/blog-mosaic.svg` for the blog background. The original styling stays in `src/style.css`.

## Study activity in snapshots

New snapshots include `lessonsCompletedByType` and `reviewAnswersByType` with cumulative counts for radicals, kanji, vocabulary, and kana-only vocabulary. The `unknown` bucket retains counts for records without a recognized subject type. Published historical snapshots keep their original fields.

## Activity charts

Three stacked charts share a fixed timeline covering the 30 days up to the time the dashboard loads. They show cumulative Guru kanji, cumulative lessons, and review answers between consecutive snapshots. Dashed lines show the first snapshot observed at a higher level. Review intervals are shown when both checks fall inside the window.

`lessonsCompleted` counts visible assignments with `started_at` set. `reviewsCompleted` sums correct and incorrect meaning and reading answers across WaniKani's cumulative per-subject review statistics. One reviewed item may contribute two answers. Review bars span the period between checks because the snapshots cannot establish the distribution of answers within that period. An interval requires two consecutive review totals with no decrease. Older snapshots without lesson or review counts leave gaps. Date-only legacy snapshots are placed at their recorded UTC date boundary for chart spacing.

Snapshot collection runs daily using `cron: '7 12 * * *'` with `timezone: America/Chicago`. Manual runs can still add extra checks; each timestamped check is retained separately, and only an identical timestamp replaces an existing entry. History retains up to 366 days / 1,500 checks. The chart and history display Central time, and legacy snapshots without a capture time are marked as time unavailable.
