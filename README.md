# git wrapped 2026

Your year on GitHub, rebuilt from your own commits. Type a username, tap through your 2026 as
full-screen story slides, and leave with a card to share.

Another app nobody asked for. Made by AMIGOS.

![The landing page: "git wrapped 2026" over a rippling grid of squares, with a username box](docs/landing.png)

![Six slides on a phone: the intro, the total, the calendar, the longest streak, the coder personality and the share card](docs/slides.png)

## What you get

1. **Intro**: "Let's look at your 2026."
2. **Total**: every contribution, with the commits, pull requests, issues and reviews behind it.
3. **Calendar**: the real contribution grid, day by day.
4. **Longest streak**: with its dates, and the streak you're on now.
5. **Busiest day and month**.
6. **Weekday vs weekend**: which days you actually ship.
7. **Top repo**: private ones are never named, only "a secret project".
8. **Top languages**: weighted by commits.
9. **Coder personality**: Streak Machine, Weekend Warrior, Sprinter, Steady Hand, December
   Panic and a few more, each with a line of copy.
10. **Your card**: download a 1080×1920 PNG, copy the link, or start again.

A year with no contributions gets its own kind slide instead of a run of empty charts.

Tap the right or left half, swipe, or use the arrow keys. Auto-play is off unless you press play.

## The idea

The contribution grid is the whole visual language. The same 371 squares (53 weeks × 7 days)
fly into a different shape on every slide: the digits of your total, a streak bar, a giant
square for your busiest day, towers for each weekday, a waffle of languages, and the mini
calendar on your card. A square's size shows how busy that day was, the way halftone print
shows tone.

<img src="docs/summary.png" alt="The last slide on a laptop: the share card on the left, the Download image, Copy link and Start again buttons on the right" width="720">

## Run it locally

You need Node.js 20 or later.

```bash
npm install
npm run dev
```

Open http://localhost:3000. Without a `GITHUB_TOKEN`, local development serves **made-up demo
years**, so you can try every slide without calling GitHub. Some usernames force a shape:

| Username | What you see |
| --- | --- |
| `streaky` | a 60-day streak |
| `weekender` | mostly Saturdays and Sundays |
| `panic` | an enormous December |
| `steady` | a little bit nearly every day |
| `sprinter` | long silences, then huge bursts |
| `sidequest` | lots of repos, no favourite |
| `secret` | a private top repo |
| `nocommits` | pull requests and reviews only |
| `zero` | nothing at all |
| `missing…` / `slowdown…` | the "no such user" and rate-limit screens |

Any other name gets its own random but repeatable year.

### With real data

Copy `.env.example` to `.env.local` and set `GITHUB_TOKEN`. Public data is all it reads, so use
a classic token with no scopes ticked, or a fine-grained token with public read-only access.

```bash
GITHUB_TOKEN=github_pat_…
```

### Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Starts the dev server |
| `npm run build` | Builds for production |
| `npm start` | Serves the production build |
| `npm test` | Runs the unit tests (stats, layouts, cache, contrast, demo data) |
| `npm run typecheck` | Type-checks without building |
| `npm run lint` | Lints |

## Deploy to Vercel

1. Push this repo to GitHub and import it at [vercel.com/new](https://vercel.com/new).
2. Add the environment variable `GITHUB_TOKEN`.
3. Deploy.

Link previews use your production domain automatically. If you serve it from somewhere else,
set `NEXT_PUBLIC_SITE_URL`. To run a public demo without a token, set `WRAP_DEMO=1`.

## How it works

- **One server route talks to GitHub.** `/api/wrap?login=` runs a single GraphQL query for
  the year's contribution calendar and per-repo commit counts. The token stays on the
  server.
- **Cached.** Each year is kept in memory for an hour, unknown users for ten minutes, and
  identical requests in flight share one call. Responses also carry
  `s-maxage=3600`, so the CDN absorbs repeat visits.
- **Errors explain and direct.** An unknown user, a rate limit, a GitHub outage and a lost
  connection each get their own message and the right next step.
- **Stats are pure functions** in `lib/stats.ts`, with unit tests: totals, streaks, busiest
  day and month, weekday split, top repo, languages, zero days and the personality rules.
- **Slides are layouts.** Each slide is a pure function from a measured box to a target for
  every square (`lib/layouts.ts`). The moving squares are drawn on one canvas, each playing
  the same framer-motion spring (stiffness 120, damping 18) with its own delay, so a phone
  never has 371 elements to restyle.
- **Sound is synthesised, not downloaded.** Every effect (the note each slide plays, count-up
  ticks, the drumroll and ta-da before your personality, the key drops on the landing page)
  is built from oscillators and filtered noise with the Web Audio API
  (`components/sound/voices.ts`). Nothing plays before the first tap or key press. Sound is
  on by default; the speaker button or M mutes it, and the choice is remembered.
- **Share images** come from `next/og`. `/api/card?login=` is the 1080×1920 download and
  `/u/[login]/opengraph-image` is the 1200×630 link preview. Both use the same card model
  as the summary slide (`lib/card.ts`).

```
app/            pages, the API routes and link previews
components/     landing, the story engine (Story, Field, slides), the card and sound
lib/            GitHub client, cache, stats, layouts, card model, demo data, tokens
assets/fonts/   static font files for the share images (SIL Open Font License)
```

## Accessibility and motion

- Every colour pair is tested for WCAG AA contrast (`lib/tokens.test.ts`).
- Keyboard: ←/→, Page Up/Down, Space, Home/End, Escape, and M to mute. Focus is always
  visible.
- Screen readers get each slide's text and final numbers, not the animation.
- Sounds are short (the longest, the drumroll, is under two seconds), never carry meaning on
  their own, and can be muted.
- With reduced motion on, slides crossfade instead of flying, and the drumroll is skipped.

Lighthouse on a production build, story page (`/u/streaky`): 92 performance (mobile), 100
(desktop), 100 accessibility, 100 best practices, 91 SEO. SEO loses a point because Next.js
streams a dynamic page's metadata to browsers; crawlers and link-preview bots get it in the
`<head>`. The landing page scores 95 or more in every category.

## Privacy

Only public GitHub data is read. Private repositories are never named, and private
contributions show up only as a count, and only if the person has turned that on in their
GitHub profile.

## Credits

Type is [Bricolage Grotesque](https://github.com/ateliertriay/bricolage) and
[Instrument Sans](https://github.com/Instrument/instrument-sans), both under the SIL Open Font
License. Not affiliated with GitHub.

Made by AMIGOS.
