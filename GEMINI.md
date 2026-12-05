# Project: sudo-chess

## Vision & Core Concept
A fast-paced, adrenaline-fueled tactical middlegame and endgame chess trainer built for mobile-first offline play (installable PWA on Android, iOS, and Desktop, with native Capacitor APK packaging deferred to a later release). Players skip repetitive openings and jump straight into balanced, asymmetric equal-material positions under Blitz clock pressure and a Move-20 Sudden-Death Lead Check.

## Tech Stack & Architecture
- **Stage 1 (Current — Offline Installable PWA inside `/prototype` and root):** Modular HTML5, CSS3, and JavaScript using `localStorage` for offline persistence of player profile, stats, ELO history, and match records, plus a Web App Manifest (`manifest.json`), locally bundled vendor assets (`/vendor/`), and a Cache-First Service Worker (`sw.js`) deployed over HTTPS via GitHub Pages.
  - **Rule Validation:** Local `chess.min.js` (legal moves, check, checkmate, stalemate, threefold repetition, insufficient material).
  - **Engine & AI:** Local `stockfish.js` (WebAssembly) for calibrated bot opponents, position fairness validation, Move-20 "Unstable Lead" evaluation, and post-game move analysis.
  - **Board & Pieces:** Locally bundled Cburnett vector SVG chess piece images inside `/vendor/pieces/` (never external CDN links or ASCII text symbols) and sleek monochrome vector UI icons.
- **Stage 2 (Deferred — Native Wrapper):** Package the web codebase via **Capacitor** (Android `.apk`/`.aab`) via GitHub Actions cloud builds when ready for Play Store / sideload distribution.

## P0 Requirements (Core Gameplay & Visuals)

### 1. Skill Selection & Calibrated Bot
- Player selects starting skill bracket: **Beginner (`200` ELO)**, **Intermediate (`700` ELO)**, **Advanced (`1500` ELO)**, or **GM (`2000` ELO)**.
- Stockfish bot auto-calibrates strength (depth, skill level, and controlled error rate) to play within `+/- 100 ELO` of the player's current rating.

### 2. Infinite Balanced Position Generator + Side Randomization
- **Procedural Equal-Weight FEN Generator:**
  - Starts directly in balanced middlegame or endgame positions (`Q=9, R=5, B=3, N=3, P=1`) supporting asymmetric piece parity (e.g., 2 Bishops vs. 2 Knights).
  - Every generated and historical FEN must pass `new Chess(fen)` validation and strictly align its active side-to-move (`w` or `b`) with the assigned player/bot turns.
- **Incoming Last-Move Context:** Every starting position displays the opponent's last move (`from` and `to` squares highlighted in warm amber) so players immediately read the board's active tempo and threats.
- **Randomized Player Color (Tactical Blitz Mode):** Players are randomly assigned **White or Black** each match, flipping the board orientation when playing Black.
- **High-Contrast Split Captured-Piece Trays:** Missing/captured pieces appear on each player's respective end inside warm light-stone pills (`#d6d1c9`) so both black and white piece SVGs have razor-sharp contrast.

### 3. Clock, Vertical 20-Move Rail & Move-20 Unstable Lead Rules
- **Regulation Clock (Moves 1–20):** **3-minute total Blitz pool** per player.
- **Live ELO Badge (Tactical Blitz Mode):** During non-GM matches, display the player's current ELO badge (`ELO 1200`) in the top-right corner of the match header (hidden in GM Historical Mode).
- **Vertical 20-Move Progress Bar:** Slim vertical gauge beside the right edge of the board displaying `1/20` through `20/20`, shifting to **bold crimson** during the Move 15–20 clutch zone and displaying `OT` in Sudden-Death Overtime.
- **Move-15 Countdown Alert:** Banner pulse warning **"5 MOVES REMAINING BEFORE LEAD CHECK"**.
- **Standard Draw Rules:** Threefold repetition, stalemate, and insufficient material immediately end the match in a **Draw**.
- **Move-20 Lead Check & Sudden-Death Overtime:**
  - After Move 20 completes, if material is tied or Stockfish detects a viable comeback line (`eval >= -0.8`), trigger **"UNSTABLE LEAD: SUDDEN DEATH OVERTIME"** with **+15s bonus** and **+15s/move increment**. Winning after trailing earns **2x ELO**.
- **Configurable Hints:** Start menu includes a **"Show Legal Move Dots"** toggle (translucent charcoal dots when enabled; zero red capture target rings on enemy pieces).

### 4. Tournament Board Aesthetics, Check/Mate Feedback & Two-Step Post-Game Flow
- **Original `sudo-chess` Palette:** Pitch-black canvas (`#0b0d0e`), elevated charcoal cards (`#181b1e`), Warm Sandstone (`#9e9383`) & Alabaster (`#eae6df`) tournament board squares, warm amber last-move highlights (`#e8da8e` / `#c2b063`), and electric cyan (`#38bdf8`) tactical accents.
- **Check & Checkmate Board Indicators:**
  - **Check:** When either King is in check (`chess.in_check()`), highlight the King's square with a high-contrast crimson border and inner red glow.
  - **Checkmate:** When checkmate occurs (`chess.in_checkmate()`), topple/rotate the defeated King `90deg` on a crimson square and pause `1.2s` so the player sees the checkmate before opening the Post-Match Summary screen.
- **Two-Step Post-Match Flow:**
  1. **Step 1 — Match Outcome & Points Summary Screen (`#screen-result`):** Opens immediately upon game end, displaying the match outcome (`YOU WON` / `YOU LOST` / `DRAW` + reason), **ELO points gained or lost** (with `2x Clutch Comeback` highlight when applicable, or `Unrated Historical Match` in GM mode), updated **Daily Tactical IQ** score, and two primary buttons: **`REVIEW THE GAME`** and **`PLAY AGAIN`**.
  2. **Step 2 — Move-by-Move Review Screen (`#screen-review`):** Opens when tapping **`REVIEW THE GAME`**, **starting at the very first move (`Move 1`, `reviewCurrentIndex = 0`)** rather than the final move. Classifies each played move into authentic tactical tiers (**`GM Move !!`**, **`Awesome !`**, **`Great`**, **`Best`**, **`Slight Miss`**, **`Blunder`**) based on evaluation/tactical impact, with `?` best-move SVG arrow overlay, floating square badges, and `< X / Y MOVES >` stepper.

## P1 Requirements (Stats Dashboard & Daily Tactical IQ)

### 5. Clutch Rewind Dashboard & Daily Tactical IQ
- **Accessible from Start Menu (`Stats & Daily IQ` button) & Post-Match Summary:**
  - **Hero Rating & Sparkline Card:** Displays current ELO, net rating delta, and a smooth SVG area/line sparkline charting rating progression across played games.
  - **Daily Tactical IQ Card (Rolling Today's Games):**
    - Computes a **Daily Tactical IQ** score (scale `80`–`165`) based on today's games: weighted from move accuracy %, brilliant/best move density, blunder avoidance, and clutch overtime conversions, paired with a daily trend badge (`+6 IQ today`).
  - **2x2 Milestone Stat Grid:**
    1. **Checkmates** (total checkmate wins)
    2. **Flawless Games** (games won with 0 blunders and 0 inaccuracies)
    3. **Brilliant Moves** (total `GM Move !!` / brilliant moves found)
    4. **Games Played** (total completed matches)
  - **Share Card Action:** One-tap `SHARE YOUR CLUTCH STATS` button copying a clean formatted summary (or Web Share API on mobile) of Rating, Daily Tactical IQ, and milestones.

## P1.5 Requirements (Onboarding, Pacing, Modes & Offline PWA Packaging)

### 6. Smooth Human-Paced Stockfish Execution, Zero-Flicker DOM Updates & Full-Screen Mobile Layout
- **Zero-Flicker In-Place Square Diffing (`ui.js`):** Build the 64 board squares once per match and update square classes, legal dots, and piece images in place on each move—never wipe `boardEl.innerHTML = ''` on every click/move so mobile WebViews never flash, reload images, or lose scroll/touch focus.
- **Full-Screen Dynamic Mobile Viewport (`styles.css` & `index.html`):** Use `viewport-fit=cover`, `height: 100dvh`, `overscroll-behavior: none`, `touch-action: manipulation`, and safe-area bottom padding (`env(safe-area-inset-bottom)`) so the live match screen fills 100% of the mobile screen with zero unused dead space at the bottom and zero accidental pull-to-refresh.
- **Natural Thinking Delay & Strict `"Thinking..."` Badge Lifecycle:** Stockfish waits `1000ms–1500ms` before replying; the `"Thinking..."` badge displays **only** while Stockfish is actively computing and clears immediately upon move execution.
- **Sliding Piece Animation:** Animate a `280ms ease-out` smooth slide of the moving piece from `fromSquare` to `toSquare` before committing the updated board state.

### 7. Lightweight Player Setup & Profile Badge (No Password Wall)
- **First-Time Onboarding Screen:** When no player profile exists in `localStorage`, show a clean dark-slate **Player Setup** card where the user sets their **Display Name / Handle** (defaults to `"Player"`) and chooses their **Starting Skill Bracket** (`Beginner 200`, `Intermediate 700`, `Advanced 1500`, `GM 2000`) once.
- **Start Menu Profile Pill:** Display an editable profile pill (Player Name + Current ELO + Bracket) at the top of the Start Menu instead of repeating the 4-button skill selector before every game.

### 8. Crisp "How to Win" Rules Card / Modal
- **One-Tap Rules Sheet:** Provide a compact **`How to Win`** button on the Start Menu that opens a scannable 3-point overlay:
  1. **Checkmate or Flag Fall:** Win by checkmate or outlast your opponent within your **3-minute Blitz** clock.
  2. **Move-20 Lead Check:** At **Move 15**, the vertical bar turns crimson for the final 5 moves. At **Move 20**, holding a clear material advantage wins instantly.
  3. **Sudden-Death Overtime:** If Move 20 ends tied or unstable, Overtime begins (**+15s bonus + 15s/move**). Winning after trailing awards **2x ELO**.

### 9. Two Distinct Game Modes: "Tactical Blitz" vs. "Play as Grandmaster"
- **Mode Switcher Tabs on Start Menu:** Dedicated 2-tab mode selector:
  1. **Tactical Blitz:** Procedural equal-weight middlegames and endgames calibrated to the player's profile skill bracket, with randomized White/Black side assignment.
  2. **Play as Grandmaster:** Step directly into iconic historical games (e.g., *Kasparov vs. Topalov 1999*, *Fischer vs. Spassky 1972*, *Carlsen vs. Caruana 2018*, *Tal vs. Botvinnik 1960*). Skill bracket selection is bypassed, the player is automatically assigned the featured GM's exact side/color (e.g., `"Play as Kasparov (White)"`), the match title and historical context banner display above the board, and Stockfish plays at master-level resistance.

### 10. 100% Offline Installable PWA & GitHub Pages Hosting
- **Zero External Runtime Dependencies:** Bundle `chess.min.js` and all 12 Cburnett SVG piece files inside `/vendor/` so the app runs completely offline without external CDN requests.
- **PWA Manifest & Icons:** Include `manifest.json` (`display: "standalone"`, `#0b0d0e` dark theme, portrait orientation) with `192x192` and `512x512` PNG app icons (`maskable` + `any`) in `icons/`.
- **Cache-First Service Worker (`sw.js`):** Pre-cache all HTML, CSS, JS, manifest, icons, and vendor assets on install so the installed app launches and plays offline in Airplane Mode.

## Product Roadmap (Parking Lot — Future Phases)
- **P2 (Replay From Blunder & Twist Modes):** Re-enter any lost game from your critical mistake with best-move arrows enabled; add non-classic arcade mode (**Bounty / Hot-Zone**).
- **P3 (Native APK & Online Multiplayer):** Package `/prototype` into a signed `.apk` via GitHub Actions + Capacitor; add real-time PvP matchmaking (`+/- 100 ELO`).

## Engineering & Coding Guidelines
- Keep chess rules (`chess.js`), FEN generation (`generator.js`), Stockfish wrapper (`engine.js`), clock/overtime state (`matchState.js`), persistent profile/stats/IQ (`statsStore.js`), UI rendering (`ui.js`), and wiring (`main.js`) in clean, modular files.
- Keep `prototype/` and root files synchronized whenever updating the live GitHub Pages PWA.