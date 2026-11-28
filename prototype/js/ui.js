/**
 * ui.js - Vibrant Board Rendering with SVG Pieces, Dual-Move Highlights & Review Badges
 */
const ChessUI = (() => {
    // High-resolution Cburnett SVG piece set
    const pieceBaseUrl = 'https://raw.githubusercontent.com/lichess-org/lila/master/public/piece/cburnett/';
    const pieceImages = {
        p: 'bP.svg', n: 'bN.svg', b: 'bB.svg', r: 'bR.svg', q: 'bQ.svg', k: 'bK.svg',
        P: 'wP.svg', N: 'wN.svg', B: 'wB.svg', R: 'wR.svg', Q: 'wQ.svg', K: 'wK.svg'
    };

    let selectedSquare = null;
    let legalMoves = [];
    let lastMove = null; // { from: 'e2', to: 'e4' }
    let onMoveMadeCallback = null;
    let reviewMode = false;
    let floatingBadgeData = null; // { square: 'e4', type: 'best' }

    function isMoveHintsEnabled() {
        const toggle = document.getElementById('move-hints-toggle');
        return toggle ? toggle.checked : true;
    }

    /**
     * Render the chess board
     * @param {Chess} chess - chess.js instance
     * @param {string} boardElementId 
     * @param {boolean} interactive 
     * @param {Function} onMove 
     */
    function renderBoard(chess, boardElementId, interactive = true, onMove = null) {
        if (onMove) onMoveMadeCallback = onMove;
        const boardEl = document.getElementById(boardElementId);
        if (!boardEl) return;

        boardEl.innerHTML = '';
        const board = chess.board();
        const showHints = isMoveHintsEnabled();

        // Clear previous arrows if match board
        if (boardElementId === 'chess-board') {
            const svg = document.getElementById('arrow-svg');
            if (svg) svg.innerHTML = '';
        }

        for (let r = 0; r < 8; r++) {
            for (let c = 0; c < 8; c++) {
                const squareEl = document.createElement('div');
                const isLight = (r + c) % 2 === 0;
                squareEl.className = `square ${isLight ? 'light' : 'dark'}`;

                const fileNames = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
                const rankNames = ['8', '7', '6', '5', '4', '3', '2', '1'];
                const squareName = fileNames[c] + rankNames[r];
                squareEl.dataset.square = squareName;

                // 1. Last Move (Origin + Destination)
                if (lastMove && (lastMove.from === squareName || lastMove.to === squareName)) {
                    squareEl.classList.add('last-move');
                }

                if (selectedSquare === squareName) {
                    squareEl.classList.add('selected');
                }

                // 2. Legal Move Indicators (Only if enabled in menu; no red capture rings)
                if (showHints) {
                    const legalMatch = legalMoves.find(m => m.to === squareName);
                    if (legalMatch) {
                        const dot = document.createElement('div');
                        dot.className = 'legal-dot';
                        squareEl.appendChild(dot);
                    }
                }

                // 3. Render Piece SVG
                const piece = board[r][c];
                if (piece) {
                    const img = document.createElement('img');
                    const key = piece.color === 'w' ? piece.type.toUpperCase() : piece.type.toLowerCase();
                    img.src = pieceBaseUrl + pieceImages[key];
                    img.className = 'piece-img';
                    squareEl.appendChild(img);
                }

                // 4. Floating Rating Badge (Review Mode Only)
                if (reviewMode && floatingBadgeData && floatingBadgeData.square === squareName) {
                    const badge = document.createElement('div');
                    badge.className = 'rating-badge';
                    badge.textContent = getBadgeSymbol(floatingBadgeData.type);
                    squareEl.appendChild(badge);
                }

                if (interactive) {
                    squareEl.addEventListener('click', () => handleSquareClick(squareName, chess));
                }

                boardEl.appendChild(squareEl);
            }
        }

        updateMaterialAndCaptured(chess);
    }

    function getBadgeSymbol(type) {
        switch (type) {
            case 'brilliant': return '!!';
            case 'best': return '★';
            case 'good': return '✓';
            case 'inaccuracy': return '?!';
            case 'blunder': return '?';
            default: return '';
        }
    }

    function handleSquareClick(squareName, chess) {
        const piece = chess.get(squareName);

        if (selectedSquare === squareName) {
            selectedSquare = null;
            legalMoves = [];
            renderBoard(chess, 'chess-board', true, onMoveMadeCallback);
            return;
        }

        if (selectedSquare && legalMoves.some(m => m.to === squareName)) {
            const move = legalMoves.find(m => m.to === squareName);
            selectedSquare = null;
            legalMoves = [];
            lastMove = { from: move.from, to: move.to };
            if (onMoveMadeCallback) {
                onMoveMadeCallback(move);
            }
            return;
        }

        if (piece && piece.color === chess.turn()) {
            selectedSquare = squareName;
            legalMoves = chess.moves({ square: squareName, verbose: true });
            renderBoard(chess, 'chess-board', true, onMoveMadeCallback);
        } else {
            selectedSquare = null;
            legalMoves = [];
            renderBoard(chess, 'chess-board', true, onMoveMadeCallback);
        }
    }

    function updateMaterialAndCaptured(chess) {
        const board = chess.board();
        const counts = { w: { p:0, n:0, b:0, r:0, q:0 }, b: { p:0, n:0, b:0, r:0, q:0 } };
        const values = { p: 1, n: 3, b: 3, r: 5, q: 9 };

        for (let r = 0; r < 8; r++) {
            for (let c = 0; c < 8; c++) {
                const piece = board[r][c];
                if (piece && piece.type !== 'k') {
                    counts[piece.color][piece.type]++;
                }
            }
        }

        const startCounts = { p: 8, n: 2, b: 2, r: 2, q: 1 };
        
        let whiteCapturedHtml = '';
        let blackCapturedHtml = '';
        let whiteScore = 0;
        let blackScore = 0;

        for (const type of ['q', 'r', 'b', 'n', 'p']) {
            const whiteMissing = startCounts[type] - counts.w[type];
            const blackMissing = startCounts[type] - counts.b[type];

            whiteScore += counts.w[type] * values[type];
            blackScore += counts.b[type] * values[type];

            if (whiteMissing > 0) {
                for (let i = 0; i < whiteMissing; i++) {
                    blackCapturedHtml += `<img src="${pieceBaseUrl}${pieceImages[type.toUpperCase()]}" style="width:16px; height:16px; margin-right:-4px;">`;
                }
            }
            if (blackMissing > 0) {
                for (let i = 0; i < blackMissing; i++) {
                    whiteCapturedHtml += `<img src="${pieceBaseUrl}${pieceImages[type]}" style="width:16px; height:16px; margin-right:-4px;">`;
                }
            }
        }

        const diff = whiteScore - blackScore;
        const diffStr = diff > 0 ? `+${diff}` : (diff < 0 ? `${diff}` : '');

        const topDelta = document.getElementById('material-delta-top');
        const botDelta = document.getElementById('material-delta-bottom');
        const topCaptured = document.getElementById('captured-top');
        const botCaptured = document.getElementById('captured-bottom');

        if (topDelta && botDelta) {
            topDelta.textContent = diff < 0 ? `+${Math.abs(diff)}` : '';
            botDelta.textContent = diff > 0 ? diffStr : '';
        }

        if (topCaptured && botCaptured) {
            topCaptured.innerHTML = whiteCapturedHtml;
            botCaptured.innerHTML = blackCapturedHtml;
        }
    }

    function drawArrow(svgId, fromSquare, toSquare) {
        const svg = document.getElementById(svgId);
        if (!svg) return;
        svg.innerHTML = '';
        if (!fromSquare || !toSquare) return;

        const fileMap = { a: 0, b: 1, c: 2, d: 3, e: 4, f: 5, g: 6, h: 7 };
        const rankMap = { '8': 0, '7': 1, '6': 2, '5': 3, '4': 4, '3': 5, '2': 6, '1': 7 };

        const x1 = (fileMap[fromSquare[0]] + 0.5) * 12.5;
        const y1 = (rankMap[fromSquare[1]] + 0.5) * 12.5;
        const x2 = (fileMap[toSquare[0]] + 0.5) * 12.5;
        const y2 = (rankMap[toSquare[1]] + 0.5) * 12.5;

        const defs = document.createElementNS('http://www.w3.org/2000/svg', 'defs');
        const marker = document.createElementNS('http://www.w3.org/2000/svg', 'marker');
        marker.setAttribute('id', 'arrowhead');
        marker.setAttribute('markerWidth', '6');
        marker.setAttribute('markerHeight', '6');
        marker.setAttribute('refX', '4');
        marker.setAttribute('refY', '3');
        marker.setAttribute('orient', 'auto');

        const polygon = document.createElementNS('http://www.w3.org/2000/svg', 'polygon');
        polygon.setAttribute('points', '0 0, 6 3, 0 6');
        polygon.setAttribute('fill', '#38bdf8'); // Electric Cyan arrow
        marker.appendChild(polygon);
        defs.appendChild(marker);
        svg.appendChild(defs);

        const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
        line.setAttribute('x1', `${x1}%`);
        line.setAttribute('y1', `${y1}%`);
        line.setAttribute('x2', `${x2}%`);
        line.setAttribute('y2', `${y2}%`);
        line.setAttribute('stroke', '#38bdf8');
        line.setAttribute('stroke-width', '4');
        line.setAttribute('stroke-opacity', '0.85');
        line.setAttribute('marker-end', 'url(#arrowhead)');
        svg.appendChild(line);
    }

    return {
        renderBoard,
        drawArrow,
        setLastMove: (m) => { lastMove = m; },
        setReviewMode: (val) => { reviewMode = val; },
        setFloatingBadge: (data) => { floatingBadgeData = data; }
    };
})();