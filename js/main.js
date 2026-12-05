/**
 * main.js - App entry point wiring menu, randomized side (White/Black), incoming lastMove, and review
 */
document.addEventListener('DOMContentLoaded', () => {
    let selectedElo = 700;
    let selectedLevelName = 'Intermediate';
    let isGmMode = false;
    let currentMatchFen = '';
    let initialLastMove = null;
    let playerColor = 'w';
    let isMatchActive = false;

    // Review navigation state
    let reviewHistory = [];
    let reviewCurrentIndex = -1;
    let reviewChess = null;

    ChessEngine.init();

    // DOM Elements
    const screenSetup = document.getElementById('screen-setup');
    const screenMenu = document.getElementById('screen-menu');
    const screenMatch = document.getElementById('screen-match');
    const screenResult = document.getElementById('screen-result');
    const screenReview = document.getElementById('screen-review');
    const screenStats = document.getElementById('screen-stats');
    const liveEloBadge = document.getElementById('live-elo-badge');

    const setupNameInput = document.getElementById('setup-name-input');
    const setupSkillBtns = document.querySelectorAll('#setup-skill-grid .skill-btn');
    const saveProfileBtn = document.getElementById('save-profile-btn');
    const profileBadge = document.getElementById('profile-badge');

    const tabBlitz = document.getElementById('tab-tactical-blitz');
    const tabGm = document.getElementById('tab-gm-mode');
    const modeDesc = document.getElementById('mode-description');

    const howToWinBtn = document.getElementById('how-to-win-btn');
    const howToWinModal = document.getElementById('how-to-win-modal');
    const closeHowToWinBtn = document.getElementById('close-how-to-win-btn');
    const gotItBtn = document.getElementById('got-it-btn');
    const installAppBtn = document.getElementById('install-app-btn');

    let deferredInstallPrompt = null;
    window.addEventListener('beforeinstallprompt', (e) => {
        e.preventDefault();
        deferredInstallPrompt = e;
        if (installAppBtn) installAppBtn.classList.remove('hidden');
    });

    if (installAppBtn) {
        installAppBtn.addEventListener('click', async () => {
            if (!deferredInstallPrompt) return;
            deferredInstallPrompt.prompt();
            await deferredInstallPrompt.userChoice;
            deferredInstallPrompt = null;
            installAppBtn.classList.add('hidden');
        });
    }

    const startMatchBtn = document.getElementById('start-match-btn');
    const openStatsBtn = document.getElementById('open-stats-btn');
    const statsBackBtn = document.getElementById('stats-back-btn');
    const shareStatsBtn = document.getElementById('share-stats-btn');
    const resignBtn = document.getElementById('resign-btn');
    const matchBanner = document.getElementById('match-banner');
    const bannerText = document.getElementById('banner-text');
    const gmMatchBanner = document.getElementById('gm-match-banner');
    const opponentThinking = document.getElementById('opponent-thinking');

    // Profile Setup & Initialization
    let setupElo = 700;
    let setupBracket = 'Intermediate';

    function syncProfileUI() {
        const profile = StatsStore.getProfile() || { displayName: 'Player', bracketName: 'Intermediate', startingElo: 700 };
        const stats = StatsStore.getStats();
        selectedElo = stats.currentElo || profile.startingElo;
        selectedLevelName = StatsStore.getBracketName(selectedElo);

        const nameEl = document.getElementById('badge-player-name');
        const eloEl = document.getElementById('badge-player-elo');
        const bracketEl = document.getElementById('badge-player-bracket');
        if (nameEl) nameEl.textContent = profile.displayName;
        if (eloEl) eloEl.textContent = `${selectedElo} ELO`;
        if (bracketEl) bracketEl.textContent = selectedLevelName;
    }

    if (!StatsStore.hasProfile()) {
        switchScreen(screenSetup);
    } else {
        syncProfileUI();
        switchScreen(screenMenu);
    }

    setupSkillBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            setupSkillBtns.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            setupElo = parseInt(btn.dataset.elo, 10);
            setupBracket = btn.dataset.level;
        });
    });

    if (saveProfileBtn) {
        saveProfileBtn.addEventListener('click', () => {
            StatsStore.saveProfile({
                displayName: setupNameInput ? setupNameInput.value : 'Player',
                bracketName: setupBracket,
                startingElo: setupElo
            });
            syncProfileUI();
            switchScreen(screenMenu);
        });
    }

    if (profileBadge) {
        profileBadge.addEventListener('click', () => {
            const profile = StatsStore.getProfile();
            if (profile && setupNameInput) {
                setupNameInput.value = profile.displayName;
            }
            switchScreen(screenSetup);
        });
    }

    // 2-Tab Mode Switcher
    if (tabBlitz && tabGm) {
        tabBlitz.addEventListener('click', () => {
            isGmMode = false;
            tabBlitz.classList.add('active');
            tabGm.classList.remove('active');
            if (modeDesc) modeDesc.textContent = 'Balanced middlegames calibrated to your ELO with randomized White/Black sides.';
        });

        tabGm.addEventListener('click', () => {
            isGmMode = true;
            tabGm.classList.add('active');
            tabBlitz.classList.remove('active');
            if (modeDesc) modeDesc.textContent = 'Step into iconic historical games as the featured Grandmaster against master-level Stockfish.';
        });
    }

    // How to Win Modal
    if (howToWinBtn && howToWinModal) {
        howToWinBtn.addEventListener('click', () => howToWinModal.classList.remove('hidden'));
        if (closeHowToWinBtn) closeHowToWinBtn.addEventListener('click', () => howToWinModal.classList.add('hidden'));
        if (gotItBtn) gotItBtn.addEventListener('click', () => howToWinModal.classList.add('hidden'));
        howToWinModal.addEventListener('click', (e) => {
            if (e.target === howToWinModal) howToWinModal.classList.add('hidden');
        });
    }

    if (openStatsBtn) {
        openStatsBtn.addEventListener('click', () => {
            renderStatsDashboard();
            switchScreen(screenStats);
        });
    }

    if (statsBackBtn) {
        statsBackBtn.addEventListener('click', () => {
            switchScreen(screenMenu);
        });
    }

    if (shareStatsBtn) {
        shareStatsBtn.addEventListener('click', async () => {
            const stats = StatsStore.getStats();
            const deltaSign = stats.netEloDelta >= 0 ? '+' : '';
            const iqSign = stats.iqDelta >= 0 ? '+' : '';
            const shareText = `SUDO CHESS - Clutch Rewind\nRating: ${stats.currentElo} (${deltaSign}${stats.netEloDelta})\nDaily Tactical IQ: ${stats.dailyIq} (${iqSign}${stats.iqDelta} today)\nCheckmates: ${stats.checkmates} | Flawless: ${stats.flawlessGames} | Brilliant: ${stats.brilliantMoves}`;

            if (navigator.share) {
                try {
                    await navigator.share({ title: 'Sudo Chess Stats', text: shareText });
                    return;
                } catch (err) {
                    // Fallback to clipboard if user cancels or share fails
                }
            }

            if (navigator.clipboard && navigator.clipboard.writeText) {
                try {
                    await navigator.clipboard.writeText(shareText);
                    const feedback = document.getElementById('share-feedback');
                    if (feedback) {
                        feedback.classList.remove('hidden');
                        setTimeout(() => feedback.classList.add('hidden'), 2500);
                    }
                } catch (err) {
                    console.warn('Clipboard copy failed:', err);
                }
            }
        });
    }

    // Start Match
    startMatchBtn.addEventListener('click', () => {
        const posData = ChessGenerator.getPosition(isGmMode);
        currentMatchFen = posData.fen;
        initialLastMove = posData.lastMove || null;

        const profile = StatsStore.getProfile() || { displayName: 'You' };
        let matchBotElo = selectedElo;
        let botLabel = selectedLevelName;

        if (isGmMode) {
            playerColor = posData.playerColor || 'w';
            matchBotElo = 2000;
            botLabel = 'GM';
            if (gmMatchBanner) {
                const gmColorLabel = playerColor === 'w' ? 'White' : 'Black';
                document.getElementById('gm-banner-title').textContent =
                    `${posData.gmName} vs. ${posData.opponentName} (${posData.year})`;
                document.getElementById('gm-banner-sub').textContent =
                    `Play as ${posData.gmName} (${gmColorLabel})`;
                gmMatchBanner.classList.remove('hidden');
            }
        } else {
            playerColor = Math.random() < 0.5 ? 'w' : 'b';
            if (gmMatchBanner) gmMatchBanner.classList.add('hidden');
        }

        const botColor = playerColor === 'w' ? 'b' : 'w';
        isMatchActive = true;
        if (opponentThinking) opponentThinking.classList.add('hidden');
        if (liveEloBadge) {
            if (isGmMode) {
                liveEloBadge.classList.add('hidden');
            } else {
                liveEloBadge.textContent = `ELO ${selectedElo}`;
                liveEloBadge.classList.remove('hidden');
            }
        }

        document.getElementById('opponent-name').textContent =
            `Stockfish (${botLabel} • ${botColor === 'w' ? 'White' : 'Black'})`;
        document.getElementById('player-display-name').textContent =
            `${isGmMode ? posData.gmName : profile.displayName} (${playerColor === 'w' ? 'White' : 'Black'})`;

        MatchState.init(currentMatchFen, matchBotElo, 1200);
        ChessUI.resetCaptures();
        ChessUI.setPlayerColor(playerColor);
        ChessUI.setLastMove(initialLastMove);
        ChessUI.setReviewMode(false);

        switchScreen(screenMatch);

        const chess = MatchState.getChess();
        const isPlayerTurnFirst = chess.turn() === playerColor;

        ChessUI.renderBoard(chess, 'chess-board', isPlayerTurnFirst, handlePlayerMove);
        MatchState.startClock(updateClocks, handleFlagFall);

        // If the FEN's active turn belongs to the bot, trigger the bot's move immediately
        if (!isPlayerTurnFirst) {
            triggerBotMove(matchBotElo);
        }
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

        if (move.captured) {
            ChessUI.recordCapture(playerColor, move.captured);
        }

        ChessUI.setLastMove({ from: move.from, to: move.to });
        ChessUI.renderBoard(chess, 'chess-board', false, null);

        if (checkEndStatus(moveResult)) return;

        triggerBotMove();
    }

    function triggerBotMove(botEloOverride) {
        if (!isMatchActive) return;
        const chess = MatchState.getChess();
        const botColor = playerColor === 'w' ? 'b' : 'w';
        const effectiveElo = botEloOverride || (isGmMode ? 2000 : selectedElo);
        const thinkDelay = 1000 + Math.floor(Math.random() * 501); // 1000ms - 1500ms

        if (opponentThinking) opponentThinking.classList.remove('hidden');

        setTimeout(() => {
            if (!isMatchActive) {
                if (opponentThinking) opponentThinking.classList.add('hidden');
                return;
            }
            ChessEngine.getBestMove(chess.fen(), effectiveElo, (bestMoveStr) => {
                if (opponentThinking) opponentThinking.classList.add('hidden');
                if (!isMatchActive || !bestMoveStr) return;

                const from = bestMoveStr.substring(0, 2);
                const to = bestMoveStr.substring(2, 4);
                const promotion = bestMoveStr.length > 4 ? bestMoveStr[4] : undefined;

                // Check if bot is capturing a piece before executing move
                const targetPiece = chess.get(to);
                const botRes = MatchState.makeMove({ from, to, promotion }, showWarningBanner, showWarningBanner);
                if (!botRes) return;

                if (targetPiece) {
                    ChessUI.recordCapture(botColor, targetPiece.type);
                }

                ChessUI.animatePieceMove('chess-board', from, to, () => {
                    ChessUI.setLastMove({ from, to });
                    ChessUI.renderBoard(MatchState.getChess(), 'chess-board', true, handlePlayerMove);
                    checkEndStatus(botRes);
                });
            });
        }, thinkDelay);
    }

    function checkEndStatus(res) {
        if (res.status === 'checkmate') {
            isMatchActive = false;
            MatchState.stopClock();
            setTimeout(() => {
                endMatch(res.winner === playerColor ? 'win' : 'loss', 'Checkmate');
            }, 1200);
            return true;
        }
        if (res.status === 'draw') {
            endMatch('draw', 'Draw');
            return true;
        }
        if (res.status === 'lead_win') {
            endMatch(res.winner === playerColor ? 'win' : 'loss', 'Lead Win');
            return true;
        }
        return false;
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

        const myTime = playerColor === 'w' ? whiteTime : blackTime;
        const botTime = playerColor === 'w' ? blackTime : whiteTime;

        pClock.textContent = MatchState.formatTime(myTime);
        oClock.textContent = MatchState.formatTime(botTime);

        pClock.classList.toggle('warning', myTime <= 30);
        oClock.classList.toggle('warning', botTime <= 30);
    }

    function handleFlagFall(flaggedColor) {
        endMatch(flaggedColor === playerColor ? 'loss' : 'win', 'Flag Fall');
    }

    function evaluateMoveTier(move, chessBefore, chessAfter) {
        const pieceValues = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
        const san = move.san || '';
        const isMate = san.includes('#') || chessAfter.in_checkmate();
        const isCheck = san.includes('+') || chessAfter.in_check();
        const capturedVal = move.captured ? (pieceValues[move.captured] || 0) : 0;
        const movedVal = pieceValues[move.piece] || 0;

        if (isMate) {
            return { label: 'GM Move !!', badge: 'brilliant', evalText: 'Checkmate!' };
        }
        if (isCheck && capturedVal >= 3) {
            return { label: 'GM Move !!', badge: 'brilliant', evalText: '+3.2 / Winning Tactic' };
        }
        if (capturedVal >= 5 || (move.promotion)) {
            return { label: 'Awesome !', badge: 'brilliant', evalText: '+2.4 / Decisive Gain' };
        }
        if (isCheck || capturedVal >= 3) {
            return { label: 'Great', badge: 'best', evalText: '+1.3 / Active Initiative' };
        }
        if (capturedVal > 0 && movedVal > capturedVal + 2) {
            return { label: 'Slight Miss', badge: 'inaccuracy', evalText: '-0.6 / Questionable Trade' };
        }
        if (san === 'O-O' || san === 'O-O-O') {
            return { label: 'Best', badge: 'best', evalText: '+0.4 / King Safety' };
        }
        return { label: 'Best', badge: 'good', evalText: '+0.2 / Solid' };
    }

    let evaluatedReviewMoves = [];

    function endMatch(outcome, reason) {
        isMatchActive = false;
        if (opponentThinking) opponentThinking.classList.add('hidden');
        MatchState.stopClock();

        reviewHistory = MatchState.getHistory();
        evaluatedReviewMoves = [];

        let brilliantCount = 0;
        let bestCount = 0;
        let goodCount = 0;
        let inaccuracyCount = 0;
        let blunderCount = 0;

        const simChess = new Chess(currentMatchFen);
        reviewHistory.forEach((m) => {
            const before = new Chess(simChess.fen());
            simChess.move({ from: m.from, to: m.to, promotion: m.promotion });
            const tier = evaluateMoveTier(m, before, simChess);
            evaluatedReviewMoves.push(tier);
            if (m.color === playerColor) {
                if (tier.badge === 'brilliant') brilliantCount++;
                else if (tier.badge === 'best') bestCount++;
                else if (tier.badge === 'good') goodCount++;
                else if (tier.badge === 'inaccuracy') inaccuracyCount++;
                else if (tier.badge === 'blunder') blunderCount++;
            }
        });

        if (outcome === 'loss' && reason === 'Resignation') {
            blunderCount = Math.max(1, blunderCount);
        }

        const totalPlayerMoves = Math.max(1, brilliantCount + bestCount + goodCount + inaccuracyCount + blunderCount);
        const accuracy = Math.min(99, Math.max(45, Math.round(
            ((brilliantCount * 100 + bestCount * 95 + goodCount * 85 + inaccuracyCount * 55 + blunderCount * 20) / totalPlayerMoves)
        )));

        const prevStats = typeof StatsStore !== 'undefined' ? StatsStore.getStats() : { currentElo: selectedElo, dailyIq: 100 };
        let updatedStats = prevStats;
        let eloDelta = 0;

        if (!isGmMode && typeof StatsStore !== 'undefined') {
            updatedStats = StatsStore.recordMatch({
                outcome,
                reason,
                opponentElo: selectedElo,
                accuracy,
                brilliant: brilliantCount,
                best: bestCount,
                good: goodCount,
                inaccuracy: inaccuracyCount,
                blunder: blunderCount,
                isOvertimeWin: outcome === 'win' && reason === 'Lead Win'
            });
            eloDelta = updatedStats.currentElo - prevStats.currentElo;
            syncProfileUI();
        }

        // Populate Step 1: Post-Match Summary (#screen-result)
        const summaryTitle = document.getElementById('summary-outcome-title');
        if (summaryTitle) {
            summaryTitle.textContent = outcome === 'win' ? 'YOU WON' : (outcome === 'loss' ? 'YOU LOST' : 'DRAW');
            summaryTitle.className = `result-outcome-title ${outcome}`;
        }
        const summaryReason = document.getElementById('summary-reason-pill');
        if (summaryReason) summaryReason.textContent = reason;

        const summaryEloVal = document.getElementById('summary-elo-value');
        const summaryEloDelta = document.getElementById('summary-elo-delta');
        if (isGmMode) {
            if (summaryEloVal) summaryEloVal.textContent = 'Unrated';
            if (summaryEloDelta) summaryEloDelta.textContent = 'Unrated GM Challenge';
        } else {
            if (summaryEloVal) summaryEloVal.textContent = `${updatedStats.currentElo} ELO`;
            if (summaryEloDelta) {
                const sign = eloDelta >= 0 ? '+' : '';
                const clutchTag = (outcome === 'win' && reason === 'Lead Win') ? ' (2x Comeback)' : '';
                summaryEloDelta.textContent = `${sign}${eloDelta} ELO${clutchTag}`;
            }
        }

        const summaryIqVal = document.getElementById('summary-iq-value');
        const summaryIqDelta = document.getElementById('summary-iq-delta');
        if (summaryIqVal) summaryIqVal.textContent = `${updatedStats.dailyIq} IQ`;
        if (summaryIqDelta) {
            const iqSign = updatedStats.iqDelta >= 0 ? '+' : '';
            summaryIqDelta.textContent = `${iqSign}${updatedStats.iqDelta} today`;
        }

        switchScreen(screenResult);

        // Prepare Step 2: Review Screen (#screen-review)
        reviewChess = new Chess(currentMatchFen);
        reviewCurrentIndex = reviewHistory.length > 0 ? 0 : -1;

        const resultText = document.getElementById('result-text');
        resultText.textContent = outcome === 'win' ? 'YOU WON' : (outcome === 'loss' ? 'YOU LOST' : 'DRAW');

        document.getElementById('count-brilliant').textContent = String(brilliantCount);
        document.getElementById('count-best').textContent = String(bestCount);
        document.getElementById('count-good').textContent = String(goodCount);
        document.getElementById('count-inaccuracy').textContent = String(inaccuracyCount);
        document.getElementById('count-blunder').textContent = String(blunderCount);

        const accuracyPill = document.getElementById('accuracy-pill');
        if (accuracyPill) {
            accuracyPill.textContent = `${accuracy}% Accuracy`;
        }

        const summaryReviewBtn = document.getElementById('summary-review-btn');
        const summaryPlayAgainBtn = document.getElementById('summary-play-again-btn');
        if (summaryReviewBtn) {
            summaryReviewBtn.onclick = () => {
                switchScreen(screenReview);
                updateReviewStep();
            };
        }
        if (summaryPlayAgainBtn) {
            summaryPlayAgainBtn.onclick = () => startMatchBtn.click();
        }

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
                reviewChess.move({
                    from: reviewHistory[i].from,
                    to: reviewHistory[i].to,
                    promotion: reviewHistory[i].promotion
                });
            }
        }

        const moveIndicator = document.getElementById('rev-move-indicator');
        const total = Math.max(1, reviewHistory.length);
        const current = Math.max(1, reviewCurrentIndex + 1);
        moveIndicator.textContent = `${current} / ${total} MOVES`;

        if (reviewCurrentIndex >= 0 && reviewHistory[reviewCurrentIndex]) {
            const m = reviewHistory[reviewCurrentIndex];
            const tier = evaluatedReviewMoves[reviewCurrentIndex] || { label: 'Best', badge: 'best', evalText: '+0.2 / Solid' };
            ChessUI.setLastMove({ from: m.from, to: m.to });
            ChessUI.setReviewMode(true);
            ChessUI.setFloatingBadge({ square: m.to, type: tier.badge });
            document.getElementById('active-move-text').textContent = `${tier.label} • ${m.san} (${m.color === playerColor ? 'YOU' : 'AI'})`;
            document.getElementById('active-move-eval').textContent = tier.evalText;
        } else {
            ChessUI.setLastMove(initialLastMove);
            ChessUI.setReviewMode(false);
            ChessUI.setFloatingBadge(null);
            document.getElementById('active-move-text').textContent = 'Starting Position';
            document.getElementById('active-move-eval').textContent = 'Equal';
        }

        ChessUI.renderBoard(reviewChess, 'review-chess-board', false, null);
    }

    function renderStatsDashboard() {
        if (typeof StatsStore === 'undefined') return;
        const stats = StatsStore.getStats();

        document.getElementById('stats-current-elo').textContent = stats.currentElo;
        const eloDeltaEl = document.getElementById('stats-elo-delta');
        const deltaSign = stats.netEloDelta >= 0 ? '+' : '';
        eloDeltaEl.textContent = `${deltaSign}${stats.netEloDelta}`;
        eloDeltaEl.classList.toggle('negative', stats.netEloDelta < 0);

        document.getElementById('stats-daily-iq').textContent = stats.dailyIq;
        const iqDeltaEl = document.getElementById('stats-iq-delta');
        const iqSign = stats.iqDelta >= 0 ? '+' : '';
        iqDeltaEl.textContent = `${iqSign}${stats.iqDelta} today`;

        document.getElementById('stats-today-games').textContent =
            `${stats.todayGamesCount} ${stats.todayGamesCount === 1 ? 'game' : 'games'} today`;

        document.getElementById('stat-checkmates').textContent = stats.checkmates;
        document.getElementById('stat-flawless').textContent = stats.flawlessGames;
        document.getElementById('stat-brilliant').textContent = stats.brilliantMoves;
        document.getElementById('stat-games-played').textContent = stats.gamesPlayed;

        renderEloSparkline(stats.eloHistory);
    }

    function renderEloSparkline(history) {
        const svg = document.getElementById('elo-sparkline-svg');
        if (!svg) return;

        const data = history && history.length > 1 ? history : [700, 700];
        const width = 300;
        const height = 80;
        const pad = 6;

        const minVal = Math.min(...data) - 15;
        const maxVal = Math.max(...data) + 15;
        const range = Math.max(1, maxVal - minVal);

        const points = data.map((val, idx) => {
            const x = (idx / (data.length - 1)) * width;
            const y = height - pad - ((val - minVal) / range) * (height - pad * 2);
            return `${x.toFixed(1)},${y.toFixed(1)}`;
        });

        const polylinePoints = points.join(' ');
        const areaPoints = `0,${height} ${polylinePoints} ${width},${height}`;

        svg.innerHTML = `
            <defs>
                <linearGradient id="eloSparkGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stop-color="#38bdf8" stop-opacity="0.35" />
                    <stop offset="100%" stop-color="#38bdf8" stop-opacity="0.0" />
                </linearGradient>
            </defs>
            <polygon points="${areaPoints}" fill="url(#eloSparkGrad)" />
            <polyline points="${polylinePoints}" fill="none" stroke="#38bdf8" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" />
        `;
    }
});
