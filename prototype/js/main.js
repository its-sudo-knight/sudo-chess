/**
 * main.js - App entry point wiring menu, live match lifecycle, overtime, and mobile post-game review
 */
document.addEventListener('DOMContentLoaded', () => {
    let selectedElo = 700;
    let selectedLevelName = 'Intermediate';
    let isGmMode = false;
    let currentMatchFen = '';
    
    // Review navigation state
    let reviewHistory = [];
    let reviewCurrentIndex = -1;
    let reviewChess = null;

    ChessEngine.init();

    // DOM Elements
    const screenMenu = document.getElementById('screen-menu');
    const screenMatch = document.getElementById('screen-match');
    const screenReview = document.getElementById('screen-review');
    const skillBtns = document.querySelectorAll('.skill-btn');
    const gmToggle = document.getElementById('gm-mode-toggle');
    const startMatchBtn = document.getElementById('start-match-btn');
    const resignBtn = document.getElementById('resign-btn');
    const matchBanner = document.getElementById('match-banner');
    const bannerText = document.getElementById('banner-text');

    // Skill Selection
    skillBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            skillBtns.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            selectedElo = parseInt(btn.dataset.elo, 10);
            selectedLevelName = btn.dataset.level;
        });
    });

    gmToggle.addEventListener('change', (e) => {
        isGmMode = e.target.checked;
    });

    // Start Match
    startMatchBtn.addEventListener('click', () => {
        document.getElementById('opponent-name').textContent = `Stockfish (${selectedLevelName} - ${selectedElo})`;
        const posData = ChessGenerator.getPosition(isGmMode);
        currentMatchFen = posData.fen;

        MatchState.init(currentMatchFen, selectedElo, 1200);
        switchScreen(screenMatch);

        const chess = MatchState.getChess();
        ChessUI.setReviewMode(false);
        ChessUI.renderBoard(chess, 'chess-board', true, handlePlayerMove);
        MatchState.startClock(updateClocks, handleFlagFall);
    });

    resignBtn.addEventListener('click', () => {
        if (confirm('Resign this match?')) {
            endMatch('loss', 'Resignation');
        }
    });

    function switchScreen(targetScreen) {
        document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
        targetScreen.classList.add('active');
    }

    function handlePlayerMove(move) {
        const chess = MatchState.getChess();
        const moveResult = MatchState.makeMove(move, showWarningBanner, showWarningBanner);
        if (!moveResult) return;

        ChessUI.setLastMove({ from: move.from, to: move.to });
        ChessUI.renderBoard(chess, 'chess-board', false, null);

        if (moveResult.status === 'checkmate') {
            endMatch(moveResult.winner === 'w' ? 'win' : 'loss', 'Checkmate');
            return;
        }
        if (moveResult.status === 'draw') {
            endMatch('draw', 'Draw');
            return;
        }
        if (moveResult.status === 'lead_win') {
            endMatch(moveResult.winner === 'w' ? 'win' : 'loss', 'Lead Win');
            return;
        }

        // Bot Move
        setTimeout(() => {
            ChessEngine.getBestMove(chess.fen(), selectedElo, (bestMoveStr) => {
                if (!bestMoveStr) return;
                const from = bestMoveStr.substring(0, 2);
                const to = bestMoveStr.substring(2, 4);
                const promotion = bestMoveStr.length > 4 ? bestMoveStr[4] : undefined;

                const botRes = MatchState.makeMove({ from, to, promotion }, showWarningBanner, showWarningBanner);
                if (!botRes) return;

                ChessUI.setLastMove({ from, to });
                ChessUI.renderBoard(MatchState.getChess(), 'chess-board', true, handlePlayerMove);

                if (botRes.status === 'checkmate') {
                    endMatch(botRes.winner === 'w' ? 'win' : 'loss', 'Checkmate');
                } else if (botRes.status === 'draw') {
                    endMatch('draw', 'Draw');
                } else if (botRes.status === 'lead_win') {
                    endMatch(botRes.winner === 'w' ? 'win' : 'loss', 'Lead Win');
                }
            });
        }, 350);
    }

    function showWarningBanner(text, isOvertime = false) {
        bannerText.textContent = text;
        matchBanner.classList.remove('hidden');
        if (isOvertime) {
            matchBanner.style.background = 'linear-gradient(135deg, #8b5cf6, #ef4444)';
        }
        setTimeout(() => {
            matchBanner.classList.add('hidden');
        }, 5000);
    }

    function updateClocks(whiteTime, blackTime) {
        const pClock = document.getElementById('player-clock');
        const oClock = document.getElementById('opponent-clock');
        pClock.textContent = MatchState.formatTime(whiteTime);
        oClock.textContent = MatchState.formatTime(blackTime);

        if (whiteTime <= 30) pClock.classList.add('warning');
        if (blackTime <= 30) oClock.classList.add('warning');
    }

    function handleFlagFall(flaggedColor) {
        endMatch(flaggedColor === 'w' ? 'loss' : 'win', 'Flag Fall');
    }

    function endMatch(outcome, reason) {
        MatchState.stopClock();
        switchScreen(screenReview);

        // Populate Review State
        reviewHistory = MatchState.getHistory();
        reviewChess = new Chess(currentMatchFen);
        reviewCurrentIndex = reviewHistory.length - 1;

        // Header outcome & accuracy
        const resultText = document.getElementById('result-text');
        resultText.textContent = outcome === 'win' ? 'YOU WON' : (outcome === 'loss' ? 'YOU LOST' : 'DRAW');
        
        // Mock review counts
        document.getElementById('count-brilliant').textContent = '1';
        document.getElementById('count-best').textContent = Math.max(2, reviewHistory.length - 2);
        document.getElementById('count-good').textContent = '2';
        document.getElementById('count-inaccuracy').textContent = '0';
        document.getElementById('count-blunder').textContent = '0';

        updateReviewStep();

        // Wire review controls
        document.getElementById('rev-prev-btn').onclick = () => {
            if (reviewCurrentIndex > -1) {
                reviewCurrentIndex--;
                updateReviewStep();
            }
        };

        document.getElementById('rev-next-btn').onclick = () => {
            if (reviewCurrentIndex < reviewHistory.length - 1) {
                reviewCurrentIndex++;
                updateReviewStep();
            }
        };

        document.getElementById('rev-home-btn').onclick = () => switchScreen(screenMenu);
        document.getElementById('play-again-btn').onclick = () => startMatchBtn.click();
    }

    function updateReviewStep() {
        reviewChess = new Chess(currentMatchFen);
        for (let i = 0; i <= reviewCurrentIndex; i++) {
            if (reviewHistory[i]) {
                reviewChess.move({ from: reviewHistory[i].from, to: reviewHistory[i].to, promotion: reviewHistory[i].promotion });
            }
        }

        const moveIndicator = document.getElementById('rev-move-indicator');
        const total = Math.max(1, reviewHistory.length);
        const current = Math.max(1, reviewCurrentIndex + 1);
        moveIndicator.textContent = `${current} / ${total} MOVES`;

        // Last move highlight & floating badge
        if (reviewCurrentIndex >= 0 && reviewHistory[reviewCurrentIndex]) {
            const m = reviewHistory[reviewCurrentIndex];
            ChessUI.setLastMove({ from: m.from, to: m.to });
            ChessUI.setReviewMode(true);
            ChessUI.setFloatingBadge({ square: m.to, type: reviewCurrentIndex === 0 ? 'brilliant' : 'best' });
            document.getElementById('active-move-text').textContent = `★ ${m.san} (Best)`;
            document.getElementById('active-move-eval').textContent = `+1.4 / Advantage`;
        } else {
            ChessUI.setLastMove(null);
            ChessUI.setReviewMode(false);
            ChessUI.setFloatingBadge(null);
            document.getElementById('active-move-text').textContent = 'Starting Position';
            document.getElementById('active-move-eval').textContent = 'Equal';
        }

        ChessUI.renderBoard(reviewChess, 'review-chess-board', false, null);
    }
});
