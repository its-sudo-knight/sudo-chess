# Project: sudo-chess

## Vision & Core Concept
A fast-paced, adrenaline-fueled tactical middlegame and endgame chess trainer built for Android (primary target), Windows, and iOS. Players skip repetitive openings and jump straight into balanced, asymmetric equal-material positions under Blitz clock pressure and a Move-20 Sudden-Death Lead Check.

## Tech Stack & Architecture
- **Stage 1 (P0 Prototype):** Modular HTML5, CSS3, and JavaScript/TypeScript inside `/prototype` for instant browser playtesting.
  - **Rule Validation:** `chess.js` (legal moves, check, checkmate, stalemate, threefold repetition, insufficient material).
  - **Engine & AI:** `stockfish.js` (WebAssembly) for calibrated bot opponents, position fairness validation, Move-20 "Unstable Lead" evaluation, and post-game move analysis.
  - **Board & Pieces:** High-resolution standard vector SVG chess pieces (such as Cburnett / Wikimedia Commons SVGs bundled locally or via reliable CDN—**never** ASCII or Unicode text characters).
- **Stage 2 (Cross-Platform Production):** Package the web codebase via **Capacitor** (Android `.apk`/`.aab` & iOS) and **Tauri/Electron** (Windows `.exe`), keeping core chess logic, custom rule engine, and UI strictly decoupled.

## P0 Requirements (Current Build Scope)

### 1. Skill Selection & Calibrated Bot
- Player selects starting skill bracket: **Beginner (`200` ELO)**, **Intermediate (`700` ELO)**, **Advanced (`1500` ELO)**, or **GM (`2000` ELO)**.
- Stockfish bot auto-calibrates strength (depth, skill level, and controlled error rate) to play within `+/- 100 ELO` of the player's current rating.

### 2. Infinite Balanced Position Generator + GM Library
- **Procedural Equal-Weight FEN Generator:**
  - Generates legal middlegame and endgame board states with **equal total material weightage** (`Q=9, R=5, B=3, N=3, P=1`).
  - Supports asymmetric piece parity (e.g., 2 Bishops + 1 Rook vs. 2 Knights + 1 Rook) so positions never repeat across hundreds of games.
  - Places both Kings legally out of check and validates the position via a fast Stockfish check (`-0.5` to `+0.5` eval) before starting the match.
- **GM Mode Filter:** Option to launch from curated historical GM middlegame/endgame FEN positions.

### 3. Clock, Move-15 Warning & Move-20 Unstable Lead Rules
- **Regulation Clock (Moves 1–20):** **3-minute total Blitz pool** per player (no per-move timer during regulation so players can focus on deep tactical calculation).
- **Move-15 Countdown Alert:** At the start of Move 15, display a clear, non-intrusive visual banner/pulse: **"5 MOVES REMAINING BEFORE LEAD CHECK"** to heighten urgency for the final 5 regulation moves.
- **Standard Draw Rules:** Threefold repetition (`isThreefoldRepetition()`), stalemate, and insufficient material immediately end the match in a **Draw** (preventing infinite increment farming in Overtime).
- **Move-20 Lead Check & Sudden-Death Overtime:**
  - After Move 20 completes (assuming no Checkmate or Draw), calculate material score (`Q=9, R=5, B=3, N=3, P=1`).
  - **Stable Lead Win:** If one player leads in material AND Stockfish confirms the lead is solid (trailing player has no tactical comeback line), the material leader wins immediately.
  - **Unstable Lead Overtime:** If material is tied OR Stockfish evaluates that the trailing player holds a viable comeback/equalizing line (`eval >= -0.8`), trigger **"UNSTABLE LEAD: SUDDEN DEATH OVERTIME"**.
  - **Overtime Clock & Win Conditions (Move 21+):** Both players immediately receive a **+15 second bonus** (minimum 15s floor) and gain **+15 seconds increment per move** from Move 21 onward. Play continues until Checkmate, Draw (threefold repetition/stalemate), clock flag-fall, or the trailing player equalizes/overtakes material to steal the win (earning **2x ELO**).
- **Forfeit Option:** Clean Resign button available at any turn.

### 4. Vibrant, Tactile Live Gameplay Board (No Mid-Game Rating Clutter)
- **Visual Consistency & Vibrant Palette:**
  - Pitch-black canvas (`#0b0d0e`), elevated charcoal HUD cards (`#181b1e`), vibrant contrasting board squares (e.g., rich lavender-slate `#8e83a8` and crisp off-white `#dcdbe2` or emerald/cream theme), and high-contrast lime-green (`#a8e063`) active/accent indicators.
- **Crisp Vector Chess Pieces:**
  - Render proper illustrated SVG chess piece images/icons (never ASCII or Unicode font glyphs) with subtle drop shadows for depth and clarity on mobile screens.
- **Clear Tactical Visual Cues:**
  - **Previous Move Highlight:** Distinct vibrant highlight (e.g., emerald/olive tint `#5b8c5a` or warm amber tint) on **both** the origin square and destination square of the last played move.
  - **Selected Piece & Legal Moves:** Clear selection glow on the active piece, tactile dots on empty legal destination squares, and ring highlights on capturable enemy pieces.
  - **Check Alert:** Subtle red radial glow under the King's square when in Check.
- **Clean HUD:** Display player/bot clocks, captured pieces & material delta (`+2`), move counter (`Move X / 20`), and Resign button. Keep move quality ratings (`Best`, `Blunder`, etc.) strictly out of live play so focus stays 100% on the board.

### 5. Post-Game Review UI Layout (Mobile-First Dark Theme)
- **Top Header Bar:**
  - Home button (left), bold Match Outcome (`YOU WON` / `OVERTIME STEAL` / `YOU LOST`) + blue Accuracy Pill (`100%`) (center), and Share button (right).
- **Move-Quality Tally & Active Move Cards:**
  - Horizontal dark pill summarizing move-rating counts with colored icons (`Brilliant`, `Best`, `Good`, `Inaccuracy`, `Blunder`).
  - Active Move Detail Card displaying the selected move's classification (`★ Best YOU`), the engine's position assessment on the right (`DRAW / Equal` or `+2.1 / Winning`), a **`?` Show Best Move** button that renders an SVG arrow on the board, and a move-share icon.
- **Board & Floating Square Badges:**
  - Shares the exact same vibrant board, vector SVG pieces, and previous-move square highlights as live gameplay, plus a **floating circular rating badge** (e.g., green star) pinned to the top-right corner of the destination square.
- **Bottom Navigation Controls:**
  - Large thumb-friendly `<` and `>` stepper buttons flanking **`X / Y MOVES`**, anchored above a full-width lime-green **`PLAY AGAIN`** button.
- **ELO Update:** Calculate and update player ELO weighted by move accuracy and match result (including 2x Clutch Comeback bonus).

## Product Roadmap (Parking Lot — Do Not Build in P0)
- **P1 (Learning Mode & Tactical Dashboard):**
  - *"Replay From Blunder"* mode allowing players to re-enter lost games from their critical mistake with visual hint arrows.
  - Local stats dashboard tracking ELO progression, move accuracy %, and detected tactical motifs (Forks, Pins, Discovered Checks, Sacrifices).
- **P2 (Twist Modes & Cosmetics):**
  - Non-classic arcade menu featuring **Bounty / Hot-Zone** mode (with Capture-Evolves and Fog of War planned later).
  - Cosmetic unlock store (board themes, piece sets, sound packs) funded by match points.
- **P3 (Online Multiplayer & Economy):**
  - User accounts, cloud profile sync, real-time PvP matchmaking (`+/- 100 ELO`), and optional entry-point/reward mechanics.

## Engineering & Coding Guidelines
- Keep the chess rules engine (`rules.js`), procedural FEN generator (`generator.js`), Stockfish worker wrapper (`engine.js`), clock/overtime state machine (`matchState.js`), and UI rendering (`ui.js`) in separate, modular files.
- Design UI mobile-first (touch-friendly tap-to-move and drag-to-move, responsive layout for portrait phones and landscape desktop).
- Keep code clean, well-commented, and free of unnecessary external frameworks in P0.