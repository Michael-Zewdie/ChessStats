# ChessStats - Claude Context

## Project Overview

ChessStats is a React-based web application that visualizes Chess.com player statistics. Users can enter any Chess.com username to view detailed rating progression, fun statistics, and interactive charts showing playing patterns and performance insights.

## Development Commands

```bash
# Start development server
npm run dev

# Build for production
npm run build

# Run linter
npm run lint

# Preview production build
npm run preview

# Unit tests (Vitest; runs in America/New_York on purpose, see vitest.config.ts)
npm test
```

Run `npm test`, `npm run lint` and `npm run build` before shipping. The build type-checks first, so a type error anywhere under `src/` (tests included) fails the Vercel deploy.

## Architecture

### Tech Stack
- **Frontend**: React 19 with TypeScript
- **Build Tool**: Vite
- **Charts**: Recharts
- **Styling**: Tailwind CSS 4.1.11 with CSS Modules
- **Routing**: React Router DOM 7.7.0

### Key Directory Structure

```
src/
├── Components/
│   ├── BasicStats/         # Rating statistics display
│   ├── ChessStatsBox/      # Fun statistics dashboard
│   ├── InputUserName/      # Username input component  
│   ├── MonthlyStats/       # Rating progression charts
│   ├── Aura/               # Aura design: orb, chart, sheet, hints, easter eggs
│   └── Wrapped/            # Year-in-review card and win chain panel
├── hooks/                  # Custom React hooks (useChessGames, useChessProfile, etc.)
├── lib/
│   ├── api/               # chessComApi.ts - shared requests, 429 retries, concurrency pool
│   ├── cache/             # archiveCache.ts - IndexedDB cache of finished monthly archives
│   ├── data/              # chessDataService.ts - main data access
│   ├── services/          # API services and statistical calculations
│   │   └── FunStats/      # Individual stat calculation services
│   └── utils/             # Helper utilities
├── Pages/                 # Page components (Dashboard, ErrorPage, landingPage, WrappedPage)
└── Types/                 # TypeScript definitions
```

## Data Flow

1. Username validation via Chess.com API
2. Parallel data fetching (games, profile, statistics)
3. Statistical analysis and chart data preparation  
4. Interactive visualization rendering

## Key Services

- **chessDataService.ts**: Main data fetching orchestration
- **chessComApi.ts**: All Chess.com requests go through here (`getJson` shares and briefly caches small responses; `fetchWithRetry` retries 429s)
- **gameService.ts**: Chess.com game archive processing; one download per player, shared by every component, finished months served from archiveCache
- **profileService.ts**: User profile and basic stats
- **monthlyStatsService.ts**: Rating progression data
- **FunStats/ services**: Individual statistic calculations (BestWin, Nemesis, Rival, etc.)
- **WrappedService.ts**: Year-in-review stats for one UTC calendar year, reusing the FunStats services
- **DiscoveryService.ts**: The "curious" stats on the Aura profile (White vs Black, first move, best/worst opening, how games end, fastest mate, closest call on the clock, tilt after a loss, fading in long sessions, best hour, giant slayer, score vs rating expectation, castling, promotions, en passant, instant rematches). Each stat returns null below its minimum sample size; tests in `__tests__/discoveries.test.ts`
- **WinChainService.ts**: On-demand beam search for a chain of wins up to a GM (uses `/pub/titled/GM`); result cached in localStorage for 30 days. It reads other players' archives directly and deliberately does not write them to archiveCache, so a search can't evict the user's own cached history

## Aura design (prototype, not on main)

- Default look on this branch: `/` is `Pages/AuraLanding.tsx`, `/profile/:username` is `Pages/AuraProfile.tsx`. The HUD is lazy-loaded at `/profile/:username/hud`, the old dashboard at `/profile/:username/classic`
- Principles: one idea per screen (the orb is your rating, the rest is a tap away), plain words over jargon, one accent color (follows the time control, gold for GMs), 8px grid, tap targets of 44px or more, everything responds to touch, `prefers-reduced-motion` respected
- Numbers come from `HudService.build`, so they match the HUD and classic views. "In 30 days" is the change since the last rating at least 30 days before the latest one
- Components in `Components/Aura/`: `Orb` (leans toward the pointer, tap, long press), `AuraChart` (drag to read, 3M/1Y/All, long ranges thinned to ~80 points, last rating per slice), `AuraLoading` (knight's tour board that fills as months load, from `useLoadProgress`), `parts.tsx` (Segment, Hint, Sheet, Toast, Backdrop, `Rolling` number that tweens from its last value), `auraUtils.ts` (`useOnce` one-time hints in localStorage, `burstPieces`, `useKonami`)
- Chess theme: a perspective chessboard floor behind everything; your rating as a piece (`chess.ts` RANKS: Pawn <600, Knight, Bishop, Rook, Queen, King 2200+) shown in the orb with a promotion bar to the next piece; verdicts use move annotations (!!, !, !?, ?!, ?, ??) in game-review colours; card titles carry a board coordinate
- Discovery cards: `Discoveries.tsx` (flip tiles built by `tiles.ts`; a tile's face and back share one grid cell so it grows to fit the longer side), `ChessCards.tsx` (ColorDuel, OpeningBook with `MiniBoard` drawing your first move, PlayClock with `ClockRing` 24-hour heat ring, MindCard for tilt and fatigue, PromotionBar, RanksSheet)
- Easter eggs: typing an opening move (e4, d4, ...) on the landing page gets a reply, as do "en passant" ("Holy hell."), "bongcloud", "Ke2", "Qh5" and "resign"; leave the landing page idle 12s and a knight hops across; long-press any orb for a burst of pieces; tap the profile orb 7 times quickly or type ↑↑↓↓←→←→BA for Grandmaster (gold) mode; a win streak of 3+ sets the orb on fire
- `:global(#root):has(.aura)` switches #root to `overflow-x: clip`, because `hidden` makes #root a scroll box and breaks the sticky desktop hero

## HUD dashboard (branch claude/hud-dashboard)

- On the HUD branch `/profile/:username` renders `Pages/HudDashboard.tsx` (on the Aura branch it's at `/profile/:username/hud`); the previous dashboard is lazy-loaded at `/profile/:username/classic` (keeps Recharts out of the main bundle)
- `HudService.build` computes everything the HUD shows from the same FunStats services as the classic view, so numbers match; tests in `__tests__/hud.test.ts`
- `GameService.progress` (EventTarget, "progress" events) reports months total/done/cached; `useLoadProgress` feeds the boot screen
- Components in `Components/Hud/`: `ArcReactor` (rings per time control, scale = max(3000, best rounded up to 500)), `Telemetry` (scrubbable chart, `compact` on phones), `Radar` (distance = your score vs them, closer = they beat you), `BootSequence`, `HudCursor` (reticle + lock-on to `[data-lock]` on mouse devices; touch pings + vibration elsewhere), `HudParts` (panels, top bar, readouts, combat log, ticker, Wrapped CTA)
- Mobile order is set with CSS `order` (`.oReactor`…`.oLog`); columns are `display: contents` below 1000px
- Optional sounds (`hudTheme.blip`) are off by default; tilt parallax (`useDeviceTilt`) needs a tap on iOS

## Wrapped page

- `WrappedStory` plays the year as slides (intro, games, rating, record, people, highlights, win chain, card) with ←/→ keys, swipe, a clickable progress bar and `?slide=card` to jump to the end
- Accent color follows the player's main time control (`theme.ts`); gold is reserved for GMs
- Cursor effects: `BoardBackground` (canvas chessboard that lights up under the pointer, ripples on click, ghost knight when idle), `TiltCard` (holographic tilt), `useMagnetic` (Next button), flip cards, spotlight tiles, scrubbable `Sparkline`. All respect `prefers-reduced-motion`

## Wrapped card

- `WrappedCard` is laid out at a fixed 1080×1350 px and scaled down for preview; the PNG export (html-to-image, loaded on demand) captures a separate still copy rendered offscreen, so tilt and animations never end up in the image
- Charts carry the information (`CardCharts.tsx`): rating line, win/draw/loss ring, games-per-month bars, people with avatars and head-to-head bars, and the win chain as a climb. The live preview passes `interactive` so hovering reveals details; the export copy doesn't
- No boxes, one accent color. Must stay inside 1350 px: long usernames and GM names shrink, climb charts over 5 nodes label only you and the GM (ratings on the steps), chains over 7 nodes collapse the middle. There is ~60 px of slack for font differences; re-measure after layout changes

## Analytics

- `trackEvent` sends to GA4 whenever gtag is loaded in production (index.html always loads it), even without `VITE_GA4_MEASUREMENT_ID`; dev stays quiet unless that variable is set. Page views are unchanged
- The dashboard "2026 Wrapped" button sends `wrapped_button_click` (params `placement` = desktop / mobile, `chess_username`); the Wrapped page sends `view_wrapped`, `finish_wrapped`, `download_wrapped` / `share_wrapped`, `search_win_chain`, `continue_win_chain`
- Every event about a player carries `chess_username` (lowercase), including `search_user` and `view_profile`. GA4 needs it registered once as an event-scoped custom dimension before reports show it

## Recent Changes

Based on recent commits, the project has undergone:
- Deployment configuration fixes
- UI scaling improvements
- Type safety enhancements and ESLint warning resolution
- Account edge case handling
- Build stability improvements

## Chess.com API Integration

Uses Chess.com Public API endpoints:
- Player profiles: `/pub/player/{username}`
- Player stats: `/pub/player/{username}/stats`
- Titled players: `/pub/titled/GM` (win chain target list)
- Game archives: `/pub/player/{username}/games/archives`
- Monthly games: `/pub/player/{username}/games/{YYYY}/{MM}`

## Data accuracy rules

- Move facts (`moves`, `first`, `castle`, `promos`, `underpromos`, `enPassant`, `clock`) come from `utils/pgnFeatures.ts`, a token scan of the PGN without replaying the game. It was checked against a full chess.js replay on 56k real games with no mismatches. En passant is a pawn capture onto rank 6/3 right after the opponent's pawn moved two squares to the adjacent file. Games from a custom position (`[SetUp "1"]`) only get `moves` and `clock`. Daily games get no `clock`
- `opening` is the family name read from the game's `eco` URL (`openingName`); `openingFamily` trims a variation down to its family
- Aborted games (both results `aborted`) are dropped in `GameService.toChessGames`; Chess.com doesn't count them, and counting them as draws broke streaks
- Usernames are trimmed and lowercased before any request (`GameService.normalize`): Chess.com rejects trailing spaces (410) and redirects capitals
- Dates in `ChessGame` are UTC ISO strings. Group by UTC for calendar-year stats (Wrapped) and charts (`getUTC*`); format "YYYY-MM-DD" keys without re-parsing them as UTC midnight, which shows the previous day in the Americas
- Archive list 404 means the user doesn't exist (`USER_NOT_FOUND`); any other failure is `UNREACHABLE` and the UI says Chess.com couldn't be reached

## Performance Considerations

- Fetch data in hooks via the services, never with raw `fetch`, so requests stay shared and rate-limit safe
- Dashboard fetches games once and passes them down as props; don't call `useChessGames` again in children
- Bump `SCHEMA_VERSION` in archiveCache.ts whenever `ChessGame` or the raw-game mapping changes (currently 3: colour, opening and move facts)

- Large game archives (10,000+ games) may cause slower loading
- Rate limiting considerations for high-volume users
- Statistics require minimum game thresholds for accuracy

## Fun Statistics Explained

The application calculates various engaging statistics:
- **Best Win**: the highest-rated opponent you've beaten, any time control, ignoring games the opponent abandoned. (Not the biggest rating gap: a new account's first games in each time control are played at a placeholder rating, which made early wins against weak players look like upsets.)
- **Worst Loss**: the loss with the biggest rating gap in your favor, skipping each time control's first 20 games and games you abandoned
- **Win/Losing Streaks**: Consecutive game outcomes
- **Dedication**: Most games in one calendar day, in the viewer's time zone
- **Rival/Nemesis/Victim**: Opponent relationship analysis
- **Child/Parent**: 10+ consecutive wins/losses vs same opponent