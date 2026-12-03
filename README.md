# Listening stats

A web app that turns your Spotify listening history into charts: top artists, albums, tracks and genres, and how your
listening has changed over the years.

**Live site:** https://teddybknox.github.io/spotify_stats/

- `/spotify_stats/` is the landing page: drop in your export, reopen one saved in this browser, or try the sample data.
- `/spotify_stats/app/` is the dashboard. Refreshing it reopens whatever was last open in that browser; with nothing to
  reopen it goes back to the landing page.

Everything runs in the browser: the zip is unpacked and analysed on your own machine and is never uploaded anywhere.
A copy is kept in the browser (IndexedDB) so the landing page can reopen it without choosing the file again; each
saved file has a Remove button.

## Getting your data

- **Spotify:** on your [account privacy page](https://www.spotify.com/us/account/privacy/), tick
  *Extended streaming history* and request it. Spotify emails a download link, usually within a few days.
- **Apple Music:** coming soon.

Supported Spotify exports:

- **Extended streaming history** (`Streaming_History_Audio_*.json`, or `endsong_*.json` in older exports): your whole history.
- **Account data** (`StreamingHistory*.json`, `StreamingHistory_music_*.json`, `StreamingHistory_podcast_*.json`): the last year only.

You can drop the zip itself, or pick the JSON files inside it.

## What the dashboard shows

The settings bar (collapsed on phones) drives the whole page:

- **Date range:** all time, last 12 months, any single year, or custom dates.
- **Measure by:** plays or listening time.
- **Group by:** month or year.
- **Rank:** artists, tracks, albums, genres, sub-genres or decades (shows and episodes for podcasts).
- Music or podcasts, and a minimum play length (30 seconds by default, like Spotify's own counting).

The search box suggests only things in your own history; picking a result, or clicking a row in a ranked list, focuses
every chart on that artist, track, album or genre.

Panels:

- Headline numbers.
- **Top over time:** your top 3 / 5 / 8 per month or year, as totals, share, or lines.
- **Top list:** ranked top 10 / 25 / 50 with artist pictures and album covers.
- **When you listen:** weekday × hour heatmap in your local time zone.
- **Listening per month/year:** totals or daily averages.
- **New artists/tracks/...:** things you played for the first time, next to ones you already knew.
- **Genre tree:** genres and sub-genres you listen to, nested.
- **Top of each month/year:** your top artist, album and track for every period.
- **New listening:** what's grown or appeared in the selected range compared with before.

Many panels have a **Share** button that makes a 9:16 story card (1080 × 1920 image), including a Wrapped-style summary.

## Where the extra data comes from

Spotify's export has no genres, pictures or release years, so:

- **Genres** come from `public/genres.json`, a two-level genre/sub-genre map classified by Claude and refreshed by the
  *Update genres* GitHub Action.
- **Release years** (for decades) come from MusicBrainz, else Deezer, built into `public/releases.json` from
  `data/releases` by the *Update release years* Action.
- **Artist pictures and album covers** come from Deezer's public API, looked up live by name and cached in the browser.

Only artist and album names are ever sent to these services.

## Visitor stats

The live site counts visits with [Umami Cloud](https://umami.is) (no cookies, nothing from anyone's listening data).
The landing page and the dashboard have different URLs so they show up separately. The code is in
`src/lib/analytics.ts`; it only runs on `teddybknox.github.io`, not on local copies.

## Development

```sh
npm install
npm run dev      # local dev server at http://localhost:5173/spotify_stats/
npm test         # unit tests
npm run build    # production build into dist/ (also writes dist/app/index.html)
```

Stack: Vite + React + TypeScript, Recharts for charts, fflate to unzip in a Web Worker, html-to-image for story cards.

`public/sample-data.zip` is the sample behind "Try it with sample data", built by `scripts/make-sample.ts`.

## Deploying

`.github/workflows/deploy.yml` tests, builds and publishes the site to GitHub Pages on every push to `main`
(pull requests run the same tests and build in `ci.yml`). One-time setup: in the repository's
**Settings → Pages**, set **Source** to **GitHub Actions**.

Never commit real listening data: `.gitignore` blocks the usual export file names (the trimmed sample is the one
exception).
