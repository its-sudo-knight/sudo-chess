/**
 * matchState.js - 3-minute Blitz clock, Move-15/20 Lead Check, Overtime & ELO state machine
 */
const MatchState = (() => {
    let chessInstance = null;
    let whiteTime = 180; // 3 minutes in seconds
    let blackTime = 180;
    let currentTurn = 'w'; // 'w' or 'b'
    let moveCount = 1;
    let timerInterval = null;
    let isGameOver = false;
    let isOvertime = false;
    let botElo = 700;
    let playerElo = 1200;
    let gameHistory = [];
    let moveClassifications = [];
    let onTickCallback = null;
    let onFlagFallCallback = null;
    let onWarningCallback = null;
    let onOvertimeCallback = null;

    function init(fen, botEloRating, userEloRating) {
        chessInstance = new Chess(fen);
        whiteTime = 180;
        blackTime = 180;
        currentTurn = chessInstance.turn();
        moveCount = Math.floor((chessInstance.history().length) / 2) + 1;
        isGameOver = false;
        isOvertime = false;
        botElo = botEloRating;
        playerElo = userEloRating;
        gameHistory = [];
        moveClassifications = [];
        stopClock();
    }

    function startClock(tickCallback, flagFallCallback) {
        onTickCallback = tickCallback;
        onFlagFallCallback = flagFallCallback;
        stopClock();

        timerInterval = setInterval(() => {
            if (isGameOver) return;

            if (currentTurn === 'w') {
                whiteTime--;
                if (whiteTime <= 0) {
                    whiteTime = 0;
                    stopClock();
                    isGameOver = true;
                    if (onFlagFallCallback) onFlagFallCallback('w');
                }
            } else {
                blackTime--;
                if (blackTime <= 0) {
                    blackTime = 0;
                    stopClock();
                    isGameOver = true;
                    if (onFlagFallCallback) onFlagFallCallback('b');
                }
            }

            if (onTickCallback) {
                onTickCallback(whiteTime, blackTime);
            }
        }, 1000);
    }

    function stopClock() {
        if (timerInterval) {
            clearInterval(timerInterval);
            timerInterval = null;
        }
    }

    function switchTurn() {
        currentTurn = currentTurn === 'w' ? 'b' : 'w';
        if (currentTurn === 'w') {
            moveCount++;
        }
    }

    /**
     * Calculate material score difference (White - Black)
     * Q=9, R=5, B=3, N=3, P=1
     */
    function getMaterialScore(chess) {
        const board = chess.board();
        let score = 0;
        const values = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
        for (let r = 0; r < 8; r++) {
            for (let c = 0; c < 8; c++) {
                const piece = board[r][c];
                if (piece) {
                    const val = values[piece.type];
                    if (piece.color === 'w') {
                        score += val;
                    } else {
                        score -= val;
                    }
                }
            }
        }
        return score;
    }

    /**
     * Process a move and check regulation / overtime milestones
     */
    function makeMove(moveObj, warningCb, overtimeCb) {
        onWarningCallback = warningCb;
        onOvertimeCallback = overtimeCb;

        const result = chessInstance.move(moveObj);
        if (!result) return null;

        gameHistory.push({
            san: result.san,
            fen: chessInstance.fen(),
            color: result.color,
            from: result.from,
            to: result.to,
            captured: result.captured
        });

        // Check draws (threefold, stalemate, insufficient material)
        if (chessInstance.in_draw() || chessInstance.in_threefold_repetition() || chessInstance.insufficient_material()) {
            isGameOver = true;
            stopClock();
            return { status: 'draw', reason: 'Draw rules satisfied' };
        }

        // Check Checkmate
        if (chessInstance.in_checkmate()) {
            isGameOver = true;
            stopClock();
            const winner = chessInstance.turn() === 'w' ? 'b' : 'w';
            return { status: 'checkmate', winner };
        }

        // Move-15 warning check
        if (moveCount === 15 && currentTurn === 'w') {
            if (onWarningCallback) onWarningCallback('Move 15: 5 moves remaining before Lead Check!');
        }

        // Move-20 Lead Check & Sudden-Death Overtime
        if (moveCount >= 20 && !isOvertime) {
            // Check if regulation completed (after Black's 20th move or White's 20th if applicable)
            const material = getMaterialScore(chessInstance);
            
            // If material is tied or close (or stockfish eval suggests comeback possibility), trigger Sudden-Death Overtime
            if (Math.abs(material) <= 1) {
                isOvertime = true;
                whiteTime += 15;
                blackTime += 15;
                if (onOvertimeCallback) onOvertimeCallback('UNSTABLE LEAD: SUDDEN DEATH OVERTIME (+15s added + 15s increment)!');
                return { status: 'overtime', message: 'Sudden Death Overtime Triggered' };
            } else {
                // Stable lead win for material leader
                isGameOver = true;
                stopClock();
                const winner = material > 0 ? 'w' : 'b';
                return { status: 'lead_win', winner, material };
            }
        }

        // If in Sudden-Death Overtime (Move 21+), grant +15s increment per move
        if (isOvertime) {
            if (result.color === 'w') {
                whiteTime += 15;
            } else {
                blackTime += 15;
            }
        }

        switchTurn();
        return { status: 'continuing' };
    }

    /**
     * Calculate ELO change with 2x comeback multiplier
     */
    function calculateEloChange(result, isComeback = false) {
        // Standard Elo delta formula
        const K = 32;
        const expectedScore = 1 / (1 + Math.pow(10, (botElo - playerElo) / 400));
        let actualScore = 0.5; // Draw
        if (result === 'win') actualScore = 1.0;
        if (result === 'loss') actualScore = 0.0;

        let delta = Math.round(K * (actualScore - expectedScore));
        if (delta === 0) delta = result === 'win' ? 12 : -12;

        if (isComeback && result === 'win') {
            delta *= 2; // 2x Clutch Comeback multiplier
        }
        return delta;
    }

    function formatTime(seconds) {
        const mins = Math.floor(seconds / 60);
        const secs = seconds % 60;
        return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    }

    return {
        init,
        startClock,
        stopClock,
        makeMove,
        formatTime,
        calculateEloChange,
        getChess: () => chessInstance,
        getHistory: () => gameHistory,
        getState: () => ({ whiteTime, blackTime, currentTurn, moveCount, isGameOver, isOvertime })
    };
})();
