/**
 * ui.js - Vibrant Board Rendering with SVG Pieces, Orientation Flip, Dual-Move Highlights & Split Captures
 */
const ChessUI = (() => {
    const pieceBaseUrl = 'vendor/pieces/';    const pieceImages = {
        p: 'bP.svg', n: 'bN.svg', b: 'bB.svg', r: 'bR.svg', q: 'bQ.svg', k: 'bK.svg',
        P: 'wP.svg', N: 'wN.svg', B: 'wB.svg', R: 'wR.svg', Q: 'wQ.svg', K: 'wK.svg'
    };

    let selectedSquare = null;
    let legalMoves = [];
    let lastMove = null; // { from: 'c6', to: 'b6' }
    let playerColor = 'w'; // 'w' or 'b'
    let onMoveMadeCallback = null;
    let reviewMode = false;
    let floatingBadgeData = null;

    // Per-board cached DOM state for zero-flicker in-place updates
    const boardStateCache = {};

    function isMoveHintsEnabled() {
        const toggle = document.getElementById('move-hints-toggle');
        return toggle ? toggle.checked : true;
    }

    function resetCaptures() {
        selectedSquare = null;
        legalMoves = [];
    }

    function recordCapture() {
        // Material & missing pieces are computed directly from the live board state
    }

    function buildBoardDOM(boardEl, boardElementId, isFlipped) {
        boardEl.innerHTML = '';
        const squares = {};
        const fileNames = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
        const rankNames = ['8', '7', '6', '5', '4', '3', '2', '1'];

        for (let rowIdx = 0; rowIdx < 8; rowIdx++) {
            for (let colIdx = 0; colIdx < 8; colIdx++) {
                const r = isFlipped ? 7 - rowIdx : rowIdx;
                const c = isFlipped ? 7 - colIdx : colIdx;
                const squareName = fileNames[c] + rankNames[r];
                const isLight = (r + c) % 2 === 0;

                const squareEl = document.createElement('div');
                squareEl.className = `square ${isLight ? 'light' : 'dark'}`;
                squareEl.dataset.square = squareName;
                squareEl.dataset.baseClass = squareEl.className;

                squareEl.addEventListener('click', (e) => {
                    e.preventDefault();
                    const cache = boardStateCache[boardElementId];
                    if (cache && cache.interactive && cache.chess) {
                        handleSquareClick(squareName, cache.chess);
                    }
                });

                boardEl.appendChild(squareEl);
                squares[squareName] = { el: squareEl, r, c };
            }
        }

        boardStateCache[boardElementId] = {
            isFlipped,
            squares,
            chess: null,
            interactive: false
        };
        return boardStateCache[boardElementId];
    }

    function renderBoard(chess, boardElementId, interactive = true, onMove = null) {
        if (onMove) onMoveMadeCallback = onMove;
        const boardEl = document.getElementById(boardElementId);
        if (!boardEl) return;

        const isFlipped = playerColor === 'b';
        let cache = boardStateCache[boardElementId];
        if (!cache || cache.isFlipped !== isFlipped || boardEl.children.length !== 64) {
            cache = buildBoardDOM(boardEl, boardElementId, isFlipped);
        }

        cache.chess = chess;
        cache.interactive = interactive;

        if (boardElementId === 'chess-board') {
            const svg = document.getElementById('arrow-svg');
            if (svg) svg.innerHTML = '';
        }

        const board = chess.board();
        const showHints = isMoveHintsEnabled();
        const inCheck = chess.in_check();
        const inCheckmate = chess.in_checkmate();
        const activeTurn = chess.turn();

        for (const [squareName, sq] of Object.entries(cache.squares)) {
            const squareEl = sq.el;
            const { r, c } = sq;
            const piece = board[r][c];

            // 1. Update square classes in place
            const isLastMove = lastMove && (lastMove.from === squareName || lastMove.to === squareName);
            const isSelected = selectedSquare === squareName;
            const isCheckedKing = inCheck && piece && piece.type === 'k' && piece.color === activeTurn;

            squareEl.classList.toggle('last-move', Boolean(isLastMove));
            squareEl.classList.toggle('selected', isSelected);
            squareEl.classList.toggle('in-check', Boolean(isCheckedKing));

            // 2. Update legal move dot in place
            const hasLegalDot = showHints && legalMoves.some(m => m.to === squareName);
            let dotEl = squareEl.querySelector('.legal-dot');
            if (hasLegalDot && !dotEl) {
                dotEl = document.createElement('div');
                dotEl.className = 'legal-dot';
                squareEl.appendChild(dotEl);
            } else if (!hasLegalDot && dotEl) {
                dotEl.remove();
            }

            // 3. Update piece <img> in place (never recreate unchanged pieces)
            const expectedKey = piece ? (piece.color === 'w' ? piece.type.toUpperCase() : piece.type.toLowerCase()) : '';
            const expectedSrc = expectedKey ? (pieceBaseUrl + pieceImages[expectedKey]) : '';
            const isMatedKing = Boolean(inCheckmate && piece && piece.type === 'k' && piece.color === activeTurn);

            let imgEl = squareEl.querySelector('.piece-img');
            if (expectedKey) {
                if (!imgEl) {
                    imgEl = document.createElement('img');
                    imgEl.className = 'piece-img';
                    imgEl.dataset.pieceKey = expectedKey;
                    imgEl.src = expectedSrc;
                    squareEl.appendChild(imgEl);
                } else if (imgEl.dataset.pieceKey !== expectedKey) {
                    imgEl.dataset.pieceKey = expectedKey;
                    imgEl.src = expectedSrc;
                }
                imgEl.style.transition = '';
                imgEl.style.transform = '';
                imgEl.style.zIndex = '';
                imgEl.classList.toggle('checkmated-king', isMatedKing);
            } else if (imgEl) {
                imgEl.remove();
            }

            // 4. Update floating rating badge in place (Review Mode Only)
            const showBadge = reviewMode && floatingBadgeData && floatingBadgeData.square === squareName;
            let badgeEl = squareEl.querySelector('.rating-badge');
            if (showBadge) {
                const symbol = getBadgeSymbol(floatingBadgeData.type);
                if (!badgeEl) {
                    badgeEl = document.createElement('div');
                    badgeEl.className = 'rating-badge';
                    squareEl.appendChild(badgeEl);
                }
                badgeEl.textContent = symbol;
            } else if (badgeEl) {
                badgeEl.remove();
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
        if (chess.turn() !== playerColor) return;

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

        if (piece && piece.color === playerColor) {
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
        const counts = { w: { p: 0, n: 0, b: 0, r: 0, q: 0 }, b: { p: 0, n: 0, b: 0, r: 0, q: 0 } };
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
        let capturedByWhiteHtml = '';
        let capturedByBlackHtml = '';
        let whiteScore = 0;
        let blackScore = 0;

        for (const type of ['q', 'r', 'b', 'n', 'p']) {
            const whiteMissing = Math.max(0, startCounts[type] - counts.w[type]);
            const blackMissing = Math.max(0, startCounts[type] - counts.b[type]);

            whiteScore += counts.w[type] * values[type];
            blackScore += counts.b[type] * values[type];

            // White pieces missing = captured by Black
            for (let i = 0; i < whiteMissing; i++) {
                capturedByBlackHtml += `<img src="${pieceBaseUrl}${pieceImages[type.toUpperCase()]}" alt="w${type}">`;
            }
            // Black pieces missing = captured by White
            for (let i = 0; i < blackMissing; i++) {
                capturedByWhiteHtml += `<img src="${pieceBaseUrl}${pieceImages[type]}" alt="b${type}">`;
            }
        }

        const topCaptured = document.getElementById('captured-top');
        const botCaptured = document.getElementById('captured-bottom');
        const topDelta = document.getElementById('material-delta-top');
        const botDelta = document.getElementById('material-delta-bottom');

        const playerAdvantage = playerColor === 'w' ? (whiteScore - blackScore) : (blackScore - whiteScore);

        if (topCaptured && botCaptured) {
            // Top = Opponent's captures; Bottom = Player's captures
            topCaptured.innerHTML = playerColor === 'w' ? capturedByBlackHtml : capturedByWhiteHtml;
            botCaptured.innerHTML = playerColor === 'w' ? capturedByWhiteHtml : capturedByBlackHtml;
            topCaptured.style.visibility = topCaptured.innerHTML ? 'visible' : 'hidden';
            botCaptured.style.visibility = botCaptured.innerHTML ? 'visible' : 'hidden';
        }

        if (topDelta && botDelta) {
            topDelta.textContent = playerAdvantage < 0 ? `+${Math.abs(playerAdvantage)}` : '';
            botDelta.textContent = playerAdvantage > 0 ? `+${playerAdvantage}` : '';
        }
    }

    function drawArrow(svgId, fromSquare, toSquare) {
        const svg = document.getElementById(svgId);
        if (!svg) return;
        svg.innerHTML = '';
        if (!fromSquare || !toSquare) return;

        const isFlipped = playerColor === 'b';
        const fileMap = { a: 0, b: 1, c: 2, d: 3, e: 4, f: 5, g: 6, h: 7 };
        const rankMap = { '8': 0, '7': 1, '6': 2, '5': 3, '4': 4, '3': 5, '2': 6, '1': 7 };

        const col1 = isFlipped ? 7 - fileMap[fromSquare[0]] : fileMap[fromSquare[0]];
        const row1 = isFlipped ? 7 - rankMap[fromSquare[1]] : rankMap[fromSquare[1]];
        const col2 = isFlipped ? 7 - fileMap[toSquare[0]] : fileMap[toSquare[0]];
        const row2 = isFlipped ? 7 - rankMap[toSquare[1]] : rankMap[toSquare[1]];

        const x1 = (col1 + 0.5) * 12.5;
        const y1 = (row1 + 0.5) * 12.5;
        const x2 = (col2 + 0.5) * 12.5;
        const y2 = (row2 + 0.5) * 12.5;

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
        polygon.setAttribute('fill', '#38bdf8');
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

    function animatePieceMove(boardElementId, fromSquare, toSquare, callback) {
        const boardEl = document.getElementById(boardElementId);
        if (!boardEl) {
            if (callback) callback();
            return;
        }

        const fromEl = boardEl.querySelector(`.square[data-square="${fromSquare}"]`);
        const toEl = boardEl.querySelector(`.square[data-square="${toSquare}"]`);
        const pieceImg = fromEl ? fromEl.querySelector('.piece-img') : null;

        if (!fromEl || !toEl || !pieceImg) {
            if (callback) callback();
            return;
        }

        const fromRect = fromEl.getBoundingClientRect();
        const toRect = toEl.getBoundingClientRect();
        const dx = toRect.left - fromRect.left;
        const dy = toRect.top - fromRect.top;

        pieceImg.style.transition = 'transform 280ms ease-out';
        pieceImg.style.zIndex = '20';
        pieceImg.style.transform = `translate(${dx}px, ${dy}px)`;

        setTimeout(() => {
            if (callback) callback();
        }, 280);
    }

    return {
        renderBoard,
        animatePieceMove,
        drawArrow,
        resetCaptures,
        recordCapture,
        setPlayerColor: (c) => { playerColor = c; },
        getPlayerColor: () => playerColor,
        setLastMove: (m) => { lastMove = m; },
        setReviewMode: (val) => { reviewMode = val; },
        setFloatingBadge: (data) => { floatingBadgeData = data; }
    };
})();
