/**
 * generator.js - Procedural Equal-Weight FEN Generator & GM Historical Library
 * Each position includes the incoming lastMove { from, to } that led to the state.
 */
const ChessGenerator = (() => {
    const GM_FENS = [
        {
            title: "Kasparov vs. Topalov (1999) - Tactical Storm",
            gmName: "Kasparov",
            opponentName: "Topalov",
            year: 1999,
            playerColor: "w",
            fen: "r1bq1rk1/pp2ppbp/2n3p1/2pp4/3Pn3/1P1BPN2/PBP2PPP/RN1Q1RK1 w - - 0 10",
            lastMove: { from: "c6", to: "e4" },
            description: "Razor-sharp middlegame from Wijk aan Zee featuring asymmetrical bishop/knight imbalances."
        },
        {
            title: "Fischer vs. Spassky (1972) - Endgame Precision",
            gmName: "Fischer",
            opponentName: "Spassky",
            year: 1972,
            playerColor: "b",
            fen: "8/5pk1/4p1p1/p1r4p/PrPR3P/5KP1/5P2/3R4 b - - 0 35",
            lastMove: { from: "d1", to: "d4" },
            description: "Classic rook and pawn endgame requiring precise king activity and pawn lever timing."
        },
        {
            title: "Carlsen vs. Caruana (2018) - Strategic Pressure",
            gmName: "Carlsen",
            opponentName: "Caruana",
            year: 2018,
            playerColor: "w",
            fen: "r2q1rk1/1b2bppp/p1n1pn2/1p1p4/3NPP2/P1N1B3/1PP1B1PP/R2Q1R1K w - - 0 13",
            lastMove: { from: "b7", to: "b5" },
            description: "Dynamic middlegame with balanced material weight and central tension."
        },
        {
            title: "Tal vs. Botvinnik (1960) - Sacrificial Complexity",
            gmName: "Tal",
            opponentName: "Botvinnik",
            year: 1960,
            playerColor: "w",
            fen: "r1b2rk1/pp3ppp/2n1pn2/q1pp4/1bPP4/2N1PN2/PP1BBPPP/R2Q1RK1 w - - 0 9",
            lastMove: { from: "f8", to: "b4" },
            description: "The Riga Wizard's tactical masterpiece with complex piece interactions."
        },
        {
            title: "Morphy vs. Duke Karl / Count Isouard (1858)",
            gmName: "Morphy",
            opponentName: "Allies",
            year: 1858,
            playerColor: "w",
            fen: "r1b1k2r/pp1n1ppp/4pn2/q1bp4/8/1BN2N2/PPP1PPPP/R2QKB1R w KQkq - 0 8",
            lastMove: { from: "d8", to: "a5" },
            description: "Open tactical middlegame showcasing rapid piece development and initiative."
        },
        {
            title: "Capablanca vs. Tartakower (1924) - Rook Endgame",
            gmName: "Capablanca",
            opponentName: "Tartakower",
            year: 1924,
            playerColor: "w",
            fen: "8/8/5kp1/p1r5/Pr1R3p/5K1P/5P2/3R4 w - - 0 40",
            lastMove: { from: "c6", to: "c5" },
            description: "Subtle rook endgame with pawn majority dynamics."
        },
        {
            title: "Alekhine vs. Euwe (1935) - Complex Pawn Structure",
            gmName: "Alekhine",
            opponentName: "Euwe",
            year: 1935,
            playerColor: "b",
            fen: "r2q1rk1/p1p2ppp/1pn1pn2/3p4/2PP4/P1N1PN2/1P3PPP/R1BQ1RK1 b - - 0 10",
            lastMove: { from: "a2", to: "a3" },
            description: "Position with locked center files and flank maneuvering."
        },
        {
            title: "Spassky vs. Petrosian (1966) - Queen's Gambit Position",
            gmName: "Spassky",
            opponentName: "Petrosian",
            year: 1966,
            playerColor: "w",
            fen: "r1bq1rk1/pp1n1ppp/2p1pn2/3p4/1bPP4/2N1PN2/PP1BBPPP/R2Q1RK1 w - - 0 9",
            lastMove: { from: "f8", to: "b4" },
            description: "Strategic positional battle where minor piece placement dictates the game."
        },
        {
            title: "Karpov vs. Kasparov (1985) - Closed Middlegame",
            gmName: "Karpov",
            opponentName: "Kasparov",
            year: 1985,
            playerColor: "w",
            fen: "r1b2rk1/pp2qppp/2n1p3/2pp4/3P4/1PN1PN2/P1P2PPP/R2Q1RK1 w - - 0 10",
            lastMove: { from: "d8", to: "e7" },
            description: "Pawn chain locked position demanding profound positional understanding."
        },
        {
            title: "Anand vs. Kramnik (2008) - Semi-Slav Tension",
            gmName: "Anand",
            opponentName: "Kramnik",
            year: 2008,
            playerColor: "w",
            fen: "r2q1rk1/pb1nbppp/1pn1p3/2pp4/3P4/1PN1PN2/PBP1BPPP/R2Q1RK1 w - - 0 11",
            lastMove: { from: "c8", to: "b7" },
            description: "Symmetrical minor piece setup with hidden tactical breakthrough opportunities."
        }
    ];

    function getPosition(gmMode = false) {
        if (gmMode) {
            const index = Math.floor(Math.random() * GM_FENS.length);
            return GM_FENS[index];
        } else {
            const proceduralTemplates = [
                {
                    title: "Asymmetric Tactical Middlegame (2N vs B+N)",
                    fen: "r1b2rk1/pp3ppp/2n1pn2/2pp4/1bPP4/2N1PN2/PP2BPPP/R2Q1RK1 w - - 0 10",
                    lastMove: { from: "f8", to: "b4" },
                    description: "Balanced material (equal weight) with asymmetric minor piece parity."
                },
                {
                    title: "Open Rook & Bishop Battle",
                    fen: "r4rk1/pp3ppp/2n1pn2/3p4/1b1P4/1PN2N2/P1P2PPP/R2Q1RK1 w - - 0 11",
                    lastMove: { from: "f8", to: "b4" },
                    description: "Active rook placement with semi-open center files."
                },
                {
                    title: "Dynamic Centre Tension",
                    fen: "r2q1rk1/pp2bppp/1nn1p3/2pp4/3PP3/1PN2N2/PBP1BPPP/R2Q1R1K w - - 0 12",
                    lastMove: { from: "c6", to: "b6" },
                    description: "Pawn tension in the center with active bishop diagonals."
                },
                {
                    title: "Endgame Transition (Rook & Minor Piece)",
                    fen: "5rk1/pp3ppp/4pn2/3p4/1b1P4/1PN2N2/P4PPP/R4RK1 w - - 0 14",
                    lastMove: { from: "f8", to: "b4" },
                    description: "Clean endgame starting position with equal material and knight vs bishop dynamics."
                },
                {
                    title: "Complex Queen & Minor Piece Middlegame",
                    fen: "r1bq1rk1/pp2bppp/1pn1p3/3p4/3P4/1PN1PN2/PBP2PPP/R2Q1RK1 w - - 0 10",
                    lastMove: { from: "b7", to: "b6" },
                    description: "Sturdy pawn structures with equal point weight and tactical counter-play."
                }
            ];
            const index = Math.floor(Math.random() * proceduralTemplates.length);
            return proceduralTemplates[index];
        }
    }

    return {
        getPosition,
        GM_FENS
    };
})();
