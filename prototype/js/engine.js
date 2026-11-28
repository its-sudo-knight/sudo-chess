/**
 * engine.js - Stockfish WASM Wrapper & Calibrated Bot Difficulty / Evaluation
 */
const ChessEngine = (() => {
    let stockfishWorker = null;
    let isStockfishReady = false;
    let currentCallback = null;
    let evaluationCallback = null;

    // Initialize Stockfish worker from CDN via Blob URL to bypass CORS limitations
    function init() {
        try {
            const stockfishScriptUrl = 'https://cdnjs.cloudflare.com/ajax/libs/stockfish.js/10.0.2/stockfish.js';
            const workerCode = `
                importScripts('${stockfishScriptUrl}');
            `;
            const blob = new Blob([workerCode], { type: 'application/javascript' });
            stockfishWorker = new Worker(URL.createObjectURL(blob));

            stockfishWorker.onmessage = (event) => {
                const msg = event.data;
                if (typeof msg === 'string') {
                    if (msg === 'uciok') {
                        isStockfishReady = true;
                    }
                    if (msg.startsWith('bestmove') && currentCallback) {
                        const parts = msg.split(' ');
                        const bestMove = parts[1];
                        const callback = currentCallback;
                        currentCallback = null;
                        callback(bestMove);
                    }
                    if (msg.includes('info') && msg.includes('score') && evaluationCallback) {
                        parseEvaluation(msg);
                    }
                }
            };

            stockfishWorker.postMessage('uci');
            stockfishWorker.postMessage('isready');
        } catch (e) {
            console.warn('Stockfish Worker failed to initialize via CDN blob, using tactical fallback engine:', e);
            stockfishWorker = null;
        }
    }

    function parseEvaluation(infoMsg) {
        try {
            // Extract centipawn or mate score
            let score = 0;
            if (infoMsg.includes('score cp')) {
                const match = infoMsg.match(/score cp (-?\d+)/);
                if (match) {
                    score = parseInt(match[1], 10);
                }
            } else if (infoMsg.includes('score mate')) {
                const match = infoMsg.match(/score mate (-?\d+)/);
                if (match) {
                    const mateIn = parseInt(match[1], 10);
                    score = mateIn > 0 ? 10000 - mateIn * 100 : -10000 - mateIn * 100;
                }
            }
            if (evaluationCallback) {
                evaluationCallback(score);
            }
        } catch (err) {
            // Ignore parse errors
        }
    }

    /**
     * Get best move from Stockfish for given FEN and ELO bracket
     * @param {string} fen - Current board FEN
     * @param {number} elo - Bot ELO (200, 700, 1500, 2000)
     * @param {Function} callback - Callback receiving move string (e.g., 'e2e4')
     */
    function getBestMove(fen, elo, callback) {
        if (!stockfishWorker) {
            // Fallback smart legal move picker if worker unavailable
            setTimeout(() => {
                callback(getFallbackMove(fen));
            }, 300);
            return;
        }

        currentCallback = callback;

        // Calibrate Stockfish depth and skill level based on ELO
        let depth = 5;
        let skillLevel = 0;
        let movetime = 500;

        if (elo <= 200) {
            depth = 3;
            skillLevel = 1;
            movetime = 200;
        } else if (elo <= 700) {
            depth = 6;
            skillLevel = 5;
            movetime = 400;
        } else if (elo <= 1500) {
            depth = 12;
            skillLevel = 12;
            movetime = 600;
        } else {
            depth = 18;
            skillLevel = 20;
            movetime = 800;
        }

        stockfishWorker.postMessage(`setoption name Skill Level value ${skillLevel}`);
        stockfishWorker.postMessage(`position fen ${fen}`);
        stockfishWorker.postMessage(`go depth ${depth} movetime ${movetime}`);
    }

    /**
     * Evaluate position (centipawns)
     * @param {string} fen 
     * @param {Function} callback 
     */
    function evaluatePosition(fen, callback) {
        evaluationCallback = callback;
        if (!stockfishWorker) {
            callback(0);
            return;
        }
        stockfishWorker.postMessage(`position fen ${fen}`);
        stockfishWorker.postMessage('go depth 8');
    }

    /**
     * Fallback move picker using chess.js if worker is offline
     */
    function getFallbackMove(fen) {
        const tempChess = new Chess(fen);
        const legalMoves = tempChess.moves({ verbose: true });
        if (legalMoves.length === 0) return null;
        // Prefer captures or checks if available, otherwise random legal move
        const captures = legalMoves.filter(m => m.captured);
        const chosen = captures.length > 0 && Math.random() > 0.4 ? 
            captures[Math.floor(Math.random() * captures.length)] : 
            legalMoves[Math.floor(Math.random() * legalMoves.length)];
        return chosen.from + chosen.to + (chosen.promotion || '');
    }

    return {
        init,
        getBestMove,
        evaluatePosition
    };
})();
