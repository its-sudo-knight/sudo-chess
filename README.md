# Sudo Chess — Tactical Blitz & GM Trainer

An offline-first, mobile-friendly tactical chess trainer built as an installable Progressive Web App (PWA). Jump straight into equal-material middlegames and endgames under a 3-minute Blitz clock with a Move-20 Sudden-Death Lead Check, Daily Tactical IQ tracking, and a *Play as Grandmaster* historical mode.

---

## 1. Tech Stack & Storage Architecture

* **Frontend:** Vanilla HTML5, CSS3 (`100dvh` mobile-first layout), modular ES6 JavaScript
* **Chess Rules Engine:** `chess.js` (`vendor/chess.min.js`)
* **AI & Evaluation Engine:** `stockfish.js` WebAssembly (`js/engine.js`)
* **Piece Graphics:** Locally bundled Cburnett SVG set (`vendor/pieces/*.svg`)
* **Database / Persistence:** Browser `localStorage` (`js/statsStore.js`) — stores player name, ELO rating history, Daily Tactical IQ, and match milestones offline with zero external database setup required
* **Offline & Installability:** Web App Manifest (`manifest.json`) + Cache-First Service Worker (`sw.js`)
* **Hosting:** GitHub Pages (`https://its-sudo-knight.github.io/sudo-chess/`)

---

## 2. Prerequisites & Installing Required Modules

No Java, Android Studio, or database server is required. You only need:

1. **Git** (to push updates to GitHub Pages)
2. **Python 3** (pre-installed on Ubuntu/WSL to serve the app locally)
3. **Node.js** *(optional — used only for `node --check` syntax validation)*

### One-Time Offline Vendor Asset Setup (Already Bundled)
If you ever need to re-download local vendor assets for 100% offline execution:

```bash
cd ~/src/sudo-chess
mkdir -p prototype/vendor/pieces

# Download chess.js locally
curl -sL "[https://cdnjs.cloudflare.com/ajax/libs/chess.js/0.10.3/chess.min.js](https://cdnjs.cloudflare.com/ajax/libs/chess.js/0.10.3/chess.min.js)" -o prototype/vendor/chess.min.js

# Download all 12 Cburnett SVG piece files locally
for p in wP wN wB wR wQ wK bP bN bB bR bQ bK; do
  curl -sL "[https://raw.githubusercontent.com/lichess-org/lila/master/public/piece/cburnett/$](https://raw.githubusercontent.com/lichess-org/lila/master/public/piece/cburnett/$){p}.svg" -o "prototype/vendor/pieces/${p}.svg"
done