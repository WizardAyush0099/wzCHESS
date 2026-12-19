# wzChess

A complete, premium chess platform built with React 19, TypeScript, Vite, Tailwind CSS v4, `chess.js`, Stockfish 19 Lite (WASM in a Web Worker), Clerk and Supabase-ready architecture.

wzChess is not a landing page with a board picture. It is a working chess application: real legal games with clocks, real Stockfish analysis, unlimited free game review, puzzles, lessons, opening study, endgame training, social features and a full account/settings system.

---

## Quick start

```bash
npm install
npm run dev        # http://localhost:5173 (or the port Vite prints)
npm run build      # typecheck with tsc -b, then production build
npm run preview    # serve the production build
npm run typecheck  # TypeScript only
```

No environment variables are required to run and use the app. Without credentials wzChess runs in **honest local mode** (see below).

---

## What is real, and what needs a backend

wzChess never fakes an engine, an opponent, an online player, a rating or a statistic.

### Works fully now, with no account server

| Area | Status |
| --- | --- |
| Full chess rules (castling, en passant, promotion, check, checkmate, stalemate, threefold, fifty-move, insufficient material) | Real, via `chess.js` |
| Clocks, increment, unlimited games, resign, draw, rematch, takeback, premoves, sounds, coordinates, captured pieces, board flip | Real |
| Play Computer and Bot Arena (6 characters, including MR Ayush with the strongest engine configuration) | Real Stockfish 19 Lite in a Web Worker |
| Custom Bot Creator | Real, saved locally |
| Variants | King of the Hill and Three-check playable with custom end conditions. Others are labelled **Planned**. Chess960 is not offered because `chess.js` does not castle correctly under Chess960 rules. |
| Game Review | Real, unlimited and free. Every position is analysed with Stockfish; classifications, accuracy, eval graph, best lines, explanations, highlights and mistakes are saved. |
| Analysis Board | Real Stockfish multi-line analysis, eval bar, arrows, comments, variations, FEN/PGN import & export, position editor, saved studies, share links |
| Puzzles | 253 real Lichess puzzles, five modes (daily, category training, Puzzle Rush, Puzzle Streak, rated attempts). Puzzle rating is stored and updated with an Elo-style formula. |
| Lessons & coaches | 15 lessons / 44 steps with legal board demos and quizzes; 6 local, rule-based coaches with a real board demo; Arjun, the review coach, builds answers from your real game and review data. |
| Opening Explorer | 43 real opening lines; live master statistics from the public Lichess masters API (`explorer.lichess.ovh`) plus a clearly-labelled local book for continuations. If the API is unreachable, the app says so and shows the local book only. |
| Opening Trainer | Repertoires, move-by-move recall, misses recorded, review queue ordered by least-recently-practised then lowest accuracy |
| Endgame Trainer | 8 tablebase-verified winning positions; you play the winning side against real Stockfish |
| Archive, highlights, mistakes | Saved games, filters, PGN export, saved brilliant/great moves with notes and collections, engine-checked mistake practice |
| Statistics & Insights | Real charts and accuracy/phase/opening/puzzle breakdowns from your saved data |
| Leaderboards | Puzzle ratings are real. Chess ratings display **Unrated** until rated server play exists. |
| Friends, clubs, messages, notifications, tournaments, admin | Fully usable between local accounts on this device. Labeled as local mode throughout. |
| Local rooms (multiplayer preview) | Two tabs in the same browser play live over `BroadcastChannel`. The host tab validates every move, runs clocks, handles draw/resign/rematch/reconnect and saves the game (unrated). Games sync through React state so both tabs share the local login; the joining tab uses a guest display name. |

### Deliberately NOT faked — needs the backend connected

These features are visible and explained in the UI, but disabled or shown as unavailable until a server exists:

- **Internet quick matchmaking and rated online chess.** No queue is simulated and no opponent is invented.
- **Server-authoritative clocks and move validation for internet games.** The local room preview validates moves in the host tab only. `supabase/schema.sql` contains `rooms`, `room_moves` and `room_chat` tables plus notes for the required Edge Function.
- **Chess ratings.** Bullet/blitz/rapid/classical/daily start `null` and display "Unrated". Only rated server games should change them.
- **Global leaderboards, cross-device friends, messages, clubs, public tournaments, email notifications, real moderation.**
- **Cloud AI coach answers beyond prepared topics.** Coaches are transparent about being local, rule-based assistants.
- **Cloud sync of games, reviews, highlights, etc.** In local mode all data lives in this browser's `localStorage`.

The Supabase keys are read from `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` only to detect configuration; the backend sync service is not enabled in this build, so the Play Online lobby reports that matchmaking is still disabled even when keys exist. This is intentional and stated in the UI.

---

## Tech stack

- React 19 + TypeScript (strict) + Vite 7
- Tailwind CSS v4 (`@tailwindcss/vite`) with a custom design system in `src/index.css`
- `chess.js` 1.4 for rules
- `stockfish` 19 Lite single-thread WASM, copied to `public/engine/` and driven by a custom UCI client in `src/lib/engine.ts` inside a Web Worker
- `react-router-dom` 7 with lazy-loaded route modules
- `lucide-react` icons
- `@clerk/clerk-react` (optional, enabled by `VITE_CLERK_PUBLISHABLE_KEY`)
- `@supabase/supabase-js` (optional backend client; service-role key never belongs in the app)
- Self-hosted variable fonts via `@fontsource-variable` (Manrope, Newsreader, JetBrains Mono)

---

## Routes (29+ independently routable pages)

| Path | Page |
| --- | --- |
| `/` | Landing page for visitors, redirect to dashboard for signed-in users |
| `/sign-in`, `/sign-up`, `/forgot-password`, `/onboarding` | Authentication and onboarding |
| `/dashboard` | Home / dashboard |
| `/play` | Play hub |
| `/play/online` | Play Online lobby |
| `/play/online/room/:code` | Private local-preview room (`?host=1&tc=5+3` or `?join=1&name=`) |
| `/play/computer` | Play Computer |
| `/play/bots` | Bot Arena with custom bot creator |
| `/play/local` | Local two-player board (pass and play) |
| `/variants`, `/variants/:variantId` | Chess Variants |
| `/puzzles` | Puzzles home, daily puzzle, modes, recent attempts |
| `/puzzles/rush` (also `/puzzle-rush`) | Puzzle Rush — 3 minutes, 3 lives |
| `/puzzles/streak` (also `/puzzle-streak`) | Puzzle Streak — one life |
| `/puzzles/train` | Category & difficulty training |
| `/analysis` | Analysis Board (supports `?fen=`, `?game=`, `?ply=`) |
| `/review` | Game Review index |
| `/review/:gameId` | Full game review (`?auto=1` starts it immediately) |
| `/history` | Game History / Archive |
| `/highlights` | Saved Brilliant Moves & collections |
| `/mistakes` | My Mistakes & mistake trainer |
| `/openings` | Opening Explorer (supports `?opening=`) |
| `/opening-trainer` | Opening Trainer (supports `?opening=`) |
| `/lessons`, `/lessons/:lessonId` | Lessons library and lesson player |
| `/coaches`, `/coaches/:coachId` | AI Chess Coaches and coach chat |
| `/endgames` | Endgame Trainer |
| `/tournaments`, `/tournaments/:id` | Tournaments and tournament detail |
| `/leaderboards` | Leaderboards |
| `/friends` | Friends, requests, challenges, blocking |
| `/clubs` | Clubs |
| `/messages` | Direct messages (supports `?to=`) |
| `/notifications` | Notifications |
| `/admin` | Local owner console |
| `/profile`, `/profile/:username` | Player profile |
| `/stats` | Statistics & Insights |
| `/settings` | Settings |

All app routes except the auth pages are protected and require onboarding to be complete.

---

## Features in detail

### Play
- Time controls: Unlimited, 1+0, 2+1, 3+0, 3+2, 5+0, 5+3, 10+0, 10+5, 15+10, 30+0 and custom minutes + increment.
- Play Computer: 10 skill levels mapped to genuine Stockfish `Skill Level` and search depth; "Adaptive" adjusts one level only after three consecutive wins or losses against bots/computer and says so.
- Bot Arena characters: Manjeet Maulana, Raju Hawsi, Ram Swaroop, Jatt Mohammad, Lodhi, and MR Ayush — "THE UNBEATABLE" — configured with skill 20, depth 22, 2.8s move time, zero randomness and no weakening. Bot dialogue reacts to real game events.
- Custom Bot Creator: name, emoji, colour, estimated Elo, style sliders, opening preference, dialogue style; saved as a custom bot and playable.
- Board: click or drag pieces, promotion picker, legal-move dots, last-move and check highlights, arrows, coordinates, captured pieces, flip, sound effects generated with Web Audio (no audio files). Board themes: 8; piece sets: cburnett, merida, alpha.

### Game Review (free, unlimited)
- One Stockfish MultiPV-2 search per position plus the final position.
- Classifications: Brilliant, Great, Best, Excellent, Good, Book, Inaccuracy, Mistake, Blunder, Missed Win, Forced Move, Only Move. Sacrifice detection looks at opponent legal captures on the resulting position.
- Accuracy uses a Lichess-style win-percentage formula; per-phase accuracy (opening / middlegame / endgame); estimated performance shown as an accuracy-derived estimate, clearly labelled as not an official rating.
- Saved per game: summary, every move annotation, eval graph, best line, explanation, accuracy. Automatically creates saved highlights (brilliant, great, best sacrifices/wins) and saved mistakes (inaccuracy or worse).
- Move replay with eval bar, eval graph, classification counts, "Find a better move" retry trainer, and a link to the same position in the Analysis Board.
- Depth: Standard (depth 12, 300 ms/position) or Deep (depth 15, 520 ms/position). A 40-move game takes tens of seconds; keep the tab open.

### Analysis Board
- Live Stockfish with 1–4 lines, depth 8–20, click a line to play its first move, eval bar, engine arrow, manual arrows (colour from settings), comments per position, keyboard navigation (← → Home End F), flip.
- Variations: playing from an earlier position creates a new branch.
- FEN import/copy/load; PGN import and export; position editor (piece palette, eraser, side to move, castling rights, en passant square) with legality checks; saved studies; shareable position links.
- Reopens any archive game (`?game=`) and review positions (`?game=&ply=`).

### Puzzles
- Data: 253 puzzles selected from the public Lichess puzzle database (see Licences & data). Lichess format: `moves[0]` is the opponent's setup move; the solver starts at `moves[1]` and plays every second move. Helpers live in `src/lib/puzzle.ts`.
- Puzzle rating starts at 1200 (provisional, K=40 for first 10 attempts, then 24; Rush and Streak use K=16). Every attempt is recorded with puzzle rating, time, mode and rating before/after.
- Daily puzzle is deterministic per date and rated on the first completed attempt of the day; replays are practice only.
- Puzzle Rush: 3 minutes, 3 lives; puzzles start near your rating with randomised order inside rating bands. Wrong move or "Show solution" costs a life. Hint reveals only the first move.
- Puzzle Streak: one life, difficulty rises with the streak.
- Category Training: 15 themes; difficulty bands (near rating, easy ≤1200, medium 1200–1600, hard 1600–2000, expert 2000+).

### Lessons, coaches, endgames
- 15 lessons across Basics, Tactics, Openings, Endgames and Strategy; every demo line is validated as legal by the bundled validation script (44 steps, 0 illegal moves). Steps have an interactive board (play/pause/step/click moves) and some have a quiz. Completing steps and lessons awards XP once.
- Coaches: Maya (beginner), Kabir (tactics), Elena (openings), Viktor (endgames), Nadia (advanced), Arjun (game review). Each coach has prepared questions, keyword matching for free-text questions that clearly states when it cannot answer, and a board demo. Arjun's dynamic answers use your real reviewed-game statistics and improvement report.
- Endgames: 8 winning positions (queen mate, rook mate, rook vs pawn, opposition, Lucena-style rook ending, queen endings, bishop+rook mate, minor-piece ending) checked against the Lichess 7-piece Syzygy tablebase at build time. You play White against Stockfish; reaching checkmate or promoting a pawn solves the ending and saves it. Stalemate, repetition, fifty-move and insufficient material end the attempt as not solved. Practice is unrated.

### Openings
- 43 real openings, all validated legal. Explorer lets you play both sides freely; the position label comes from the local opening book; live master game counts, W/D/B percentages, most-played moves, average ratings and top games come from `https://explorer.lichess.ovh/masters`. If that API fails, the app shows an honest error and the local book only. Local book numbers count library lines, not games.
- Opening Trainer: create White/Black repertoires, manage lines, train from move 1 (opponent replies are automatic), correct/miss counters, hints (arrow), "Show answer" counts as a miss, per-line notes, review queue ordered by never practised → longest ago → lowest accuracy. Progress and notes are saved.

### Community (local mode)
- Friends: requests by username or from the local player list, accept/decline/cancel/remove, block/unblock, report, message, challenge (creates a private room + local notification).
- Messages: one-to-one plain text, unread counts, read marking, blocked conversations disabled.
- Clubs: create public/private clubs, owner can add/remove local players, members can join public clubs/leave, owner can delete.
- Tournaments: create arena/swiss/round-robin with any time control, join/withdraw, organizer starts/completes/reopens, generates score-order pairings with byes (1 point), records results manually, live standings. Not auto-played and unrated; the UI says so.
- Notifications: real events only (reviews, puzzle rating milestones, achievements, friend requests, messages, challenges, club additions). Mark read / all read / delete. Email notifications require a backend and are marked as such.
- Leaderboards: puzzle rating list is real; chess tabs show Unrated and explain why.

### Profile, Stats, Settings
- Profile: banner/avatar colour, title, bio, country, experience, playing style, public/private; XP level; ratings; games; achievements grid (17 achievements defined, unlocked from real conditions); recent games; friend/block/report actions on other profiles. Private profiles hide statistics from other local accounts.
- Statistics: timeframe filter (7/30/90/all days), results, accuracy trend (reviewed games), puzzle rating history, daily activity, game terminations, review insights (accuracy ring, phase accuracy, blunder/inaccuracy rates, averages), opening record with weakest openings, results by time control and colour, puzzle performance by theme with weakest theme, and an improvement report with strengths and prioritised next steps. Empty states explain what is needed to populate each section.
- Settings: theme (dark/light/system), 8 board themes, 3 piece sets with live preview, coordinates, legal-move dots, animations, auto-queen, premoves, default time control, preferred colour, auto-review, resign confirmation, sound on/off + volume + test, analysis depth 8–20, engine lines 1–4, eval bar default, seven notification switches, public profile, export my data (JSON), reset progress, delete account (with typed confirmation).

### Admin (local owner console)
- Moderation queue from real reports (in-game room, profile, friends), mark reviewed/dismissed with audit log entries, account list, audit log, and full local-database JSON export. **Not a secure admin panel in local mode**: there is no server role check, any signed-in local account can open it, and the UI states this prominently. The Supabase schema includes admin-only RLS policies and role notes for production.

---

## Authentication

### Local fallback (default)
When `VITE_CLERK_PUBLISHABLE_KEY` is absent, wzChess uses local accounts stored in this browser:
- Passwords are stored only as SHA-256 hashes with a fixed application salt (`wzchess-local-v1:`).
- A one-time recovery code is shown after sign-up (store it safely). Forgot password uses email/username + recovery code + new password.
- Local accounts are a development convenience, **not** server-grade authentication. Anyone with access to this browser profile can read local data.

### Clerk
Set `VITE_CLERK_PUBLISHABLE_KEY` in `.env.local`. The auth pages then render Clerk's `<SignIn />`, `<SignUp />` and recovery flow, and `ClerkAuthProvider` maps the Clerk user id to a wzChess profile. The Clerk user id becomes the profile id, which matches the Supabase RLS helper `current_user_id()` reading the JWT `sub` claim. New Clerk users are created in the local database the first time they sign in (profile sync), with onboarding completed in-app.

---

## Supabase setup

1. Create a Supabase project.
2. Open **SQL Editor** and run the contents of [`supabase/schema.sql`](supabase/schema.sql). It creates all tables, indexes, helper functions, triggers, row-level security policies, realtime publication entries and backend notes. It is written to be re-runnable.
3. Configure Clerk as the identity provider: in Supabase, enable Clerk under **Authentication → Third-party auth** (or use a Clerk session token that sets `sub` to the Clerk user id and `role` to `authenticated`). The RLS helpers read `request.jwt.claims ->> 'sub'`.
4. Copy `.env.example` to `.env.local` and set:
   ```env
   VITE_CLERK_PUBLISHABLE_KEY=...
   VITE_SUPABASE_URL=https://<project>.supabase.co
   VITE_SUPABASE_ANON_KEY=...
   ```
   Only the **anon/publishable** key belongs in the browser. Never put the `service_role` key in a `VITE_` variable, in this repo, or in chat.
5. Build the server-authoritative services as Supabase Edge Functions (Deno) using the service-role key from function secrets:
   - matchmaking queue and room creation/join,
   - move + clock validation for online rooms (`rooms`, `room_moves`),
   - rated result processing (`player_ratings`, `rating_history`),
   - puzzle rating updates (atomic: insert `puzzle_attempts` + update rating),
   - achievement grants and cross-user notifications,
   - moderation and admin actions.
   The schema comments include the per-move validation checklist.
6. The current client does not yet call Supabase for data sync. It detects configured Supabase env vars and labels matchmaking as still disabled. Connecting the client services is the next backend step.

### Schema highlights
- Tables: `profiles`, `user_preferences`, `player_ratings`, `rating_history`, `games`, `game_moves`, `game_analysis`, `move_classifications`, `analysis_collections`, `saved_highlights`, `saved_mistakes`, `saved_analyses`, `custom_bots`, `bot_games`, `puzzles`, `puzzle_attempts`, `lessons`, `coach_progress`, `openings`, `opening_repertoires`, `achievements`, `user_achievements`, `friendships`, `challenges`, `clubs`, `club_members`, `messages`, `notifications`, `tournaments`, `tournament_players`, `tournament_rounds`, `tournament_results`, `reports`, `blocked_users`, `admin_audit`, `rooms`, `room_moves`, `room_chat`.
- RLS is enabled on every table. Users can read/write only their own data except: public/visible clubs, tournaments and profiles; accepted-party social rows; read-only content (puzzles, lessons, openings, achievements); leaderboard-readable ratings (server writes only); admin-only moderation rows.
- `profiles` is protected by column-level grants so users cannot promote themselves to `admin` or edit `xp`/`role`.
- `notifications`, `player_ratings`, `rating_history`, `user_achievements` and room state have no client write policies — they are for the service role / Edge Functions.
- Admin access: `app_metadata.role = 'admin'` in the JWT or `profiles.role = 'admin'`, set only with the service role.

---

## Data storage in local mode

- `wzchess_db_v1` — main database: users, preferences, ratings, games, reviews, highlights, mistakes, collections, saved analyses, custom bots, puzzle attempts, coach progress, repertoires, social data, tournaments, reports, blocks, achievements, activity log.
- `wzchess_auth_v1` — local account records (email, username, password hash, recovery hash).
- `wzchess_session_v1` — current local session.
- `wzchess_rush_best`, `wzchess_streak_best` — device-local personal bests for Rush and Streak.
- `sessionStorage` keys under `wzroom:` — guest display name for a local room.

Example records are not seeded: the UI shows empty states until real activity exists.

---

## Project structure

```
public/
  engine/            Stockfish 19 Lite WASM build (worker entry + .wasm)
  pieces/            cburnett, merida, alpha SVGs
  bots/              six hand-written SVG character portraits
  favicon.svg
scripts/
  validate.ts        checks lesson demo lines and endgame FENs (esbuild + node)
src/
  App.tsx            routes, providers, theme sync, protected routes
  index.css          Tailwind v4 theme + design system
  types.ts           domain types
  data/
    bots.ts          6 Bot Arena characters + custom bot helpers
    openings.ts      43 openings + opening detection + book-move check
    puzzles.json     253 Lichess puzzles with categories
    learn.ts         15 lessons / 44 steps, 6 coaches
    endgames.ts      8 tablebase-verified endgames
  lib/
    chess.ts         constants, time controls, formatting, download helper
    engine.ts        UCI client for Stockfish WASM + skill levels
    useEngine.ts     React hook owning one engine worker
    review.ts        full game review pipeline and classification logic
    puzzle.ts        Lichess puzzle start/solution helpers
    stats.ts         aggregation, insights, improvement report, puzzle summary
    db.ts            local database, local auth, session
    auth.tsx         Local + Clerk auth providers
    services.ts      mutations: games, reviews, highlights, mistakes, puzzles, progress…
    achievements.ts  achievement definitions and unlock rules
    notify.ts        XP and notification helpers
    sounds.ts        Web Audio sound effects
    themes.ts        board themes, piece sets, arrow/avatar colours
  components/
    Board.tsx        custom interactive chess board
    GameRoom.tsx     full game room (computer, bot, local, variant)
    Layout.tsx       responsive sidebar/topbar navigation
    ui.tsx           buttons, cards, modal, notices, stat cards, badges…
    charts.tsx       line chart, eval graph, accuracy ring, mini bar chart
  pages/
    AuthPages.tsx, Dashboard.tsx, PlayPages.tsx, OnlinePlay.tsx,
    AnalysisPages.tsx, ArchivePages.tsx, ReviewPage.tsx, PuzzlePages.tsx,
    LearnPages.tsx, OpeningPages.tsx, CommunityPages.tsx, ProfilePages.tsx
supabase/
  schema.sql         full Postgres schema + RLS + backend notes
.env.example
```

---

## Validation & checks

- `npm run build` runs `tsc -b` and `vite build`. Both pass.
- Lesson and endgame data validation:
  ```bash
  npx esbuild scripts/validate.ts --bundle --platform=node --format=esm --outfile=/tmp/validate.mjs --log-level=error && node /tmp/validate.mjs
  # lessons 15 steps 44 endgames 8 bad 0
  ```
- The 43 opening lines were checked as legal with `chess.js` during development; puzzle solution lines are applied move by move through the puzzle helper and any malformed puzzle fails visibly in the UI rather than being skipped.
- All 8 endgame positions were verified as wins for the side to move against `https://tablebase.lichess.ovh/standard` during development.
- Live Lichess masters API was tested during development and returned real data for the explorer.

---

## Known limitations

- **Local mode is single-device.** Accounts, social data and rooms work only in this browser. Local rooms need two tabs in the same browser and depend on the host tab staying open; they are unrated.
- Local accounts share one browser login. Two tabs are the same account; the guest in a local room is a display name, not a second account.
- Guest names in local rooms are display-only for chat and result display; they are not authenticated users.
- The Supabase client sync layer and Edge Functions are not implemented yet. The schema and RLS are ready for them. Rated chess, global leaderboards and internet matchmaking remain disabled until that work is done.
- Coaches are rule-based; free-text questions outside prepared topics get an honest "I don't have a prepared answer" reply instead of a generated one.
- The Admin page is not secure in local mode and says so.
- `chess.js` does not implement Chess960 castling rules, so Chess960 is marked Planned rather than played incorrectly.
- Variant games are saved and replayable in the Analysis Board but are not run through the standard engine review.
- Browser `BroadcastChannel` is required for local rooms; unsupported browsers get an explicit error.
- Review speed depends on device CPU. Deep review on long games can take a few minutes.
- PGN export of an analysis line does not include saved comments/arrows (those live in saved wzChess analyses).

---

## Licences & data credits

- **Stockfish** — GPL-3.0. The engine files in `public/engine/` come from the `stockfish` npm package (Stockfish 19 Lite single-thread WASM). Source and licence: <https://github.com/official-stockfish/Stockfish>. wzChess loads it as a separate Web Worker; redistribute the app with Stockfish's GPL notices and source offer.
- **chess.js** — BSD-2-Clause.
- **Puzzle data** — derived from the public Lichess puzzle database (<https://database.lichess.org/#puzzles>, CC0). Puzzle ids link back to their source games on Lichess.
- **Opening explorer statistics** — live public Lichess masters database API (<https://explorer.lichess.ovh>). Data belongs to Lichess; wzChess requests it at runtime and does not bundle it.
- **Piece sets** — cburnett (Colin M.L. Burnett, CC BY-SA 3.0 / GFDL), merida (Armando Marroquin, free for use), alpha (Eric Bentzen, free for non-commercial use; check the original licence terms for commercial distribution). Files were sourced from the Lichess `lila` public assets.
- **Bot portraits** — original hand-written SVGs made for wzChess; no generated or third-party images.
- **Fonts** — Manrope, Newsreader, JetBrains Mono via Fontsource (SIL Open Font License 1.1).
- **Icons** — lucide (ISC).
- **React, Vite, Tailwind CSS, Clerk, Supabase** — their respective open-source licences.
- The wzChess name, layout and hand-written content are original to this project.

Before a commercial launch, review the piece-set and Stockfish licence obligations for your distribution model.

---

## Security notes

- Never put `SUPABASE_SERVICE_ROLE_KEY`, Clerk secret keys or other server secrets in this repo, in Vite env variables or in client code.
- Local passwords use a fixed application salt. Treat local accounts as development-only.
- Chat in local rooms applies a short profanity filter and 240-character limit. Reports go to the local moderation queue.
- Data in local mode is stored unencrypted in browser storage. Use the export and delete controls in Settings to manage it.
- The schema's RLS policies are a starting point and should be tested against your actual Clerk/Supabase JWT claim layout before production. In particular, confirm the JWT `role` is `authenticated` and `sub` is the Clerk user id so the policies apply as intended.

---

## Scripts reference

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start Vite dev server on `0.0.0.0` |
| `npm run build` | Typecheck (`tsc -b`) and build to `dist/` |
| `npm run preview` | Serve the production build |
| `npm run typecheck` | Fast type check |
