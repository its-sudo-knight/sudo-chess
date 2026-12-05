/**
 * statsStore.js - Persistent stats, ELO history, and Daily Tactical IQ computation
 */
const StatsStore = (() => {
    const STORAGE_KEY = 'sudo_chess_stats_v1';
    const PROFILE_KEY = 'sudo_chess_profile_v1';
    const DEFAULT_STARTING_ELO = 700;

    function getTodayKey() {
        const now = new Date();
        const year = now.getFullYear();
        const month = String(now.getMonth() + 1).padStart(2, '0');
        const day = String(now.getDate()).padStart(2, '0');
        return `${year}-${month}-${day}`;
    }

    function createDefaultState() {
        return {
            currentElo: DEFAULT_STARTING_ELO,
            startingElo: DEFAULT_STARTING_ELO,
            eloHistory: [DEFAULT_STARTING_ELO],
            checkmates: 0,
            flawlessGames: 0,
            brilliantMoves: 0,
            gamesPlayed: 0,
            dailyLogs: {}, // { 'YYYY-MM-DD': [ { outcome, reason, accuracy, brilliant, best, good, inaccuracy, blunder, isOvertimeWin, eloAfter, timestamp } ] }
            lastBaselineIq: 100
        };
    }

    function load() {
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            if (!raw) return createDefaultState();
            const parsed = JSON.parse(raw);
            return {
                ...createDefaultState(),
                ...parsed,
                eloHistory: Array.isArray(parsed.eloHistory) && parsed.eloHistory.length > 0
                    ? parsed.eloHistory
                    : [parsed.currentElo || DEFAULT_STARTING_ELO],
                dailyLogs: parsed.dailyLogs && typeof parsed.dailyLogs === 'object' ? parsed.dailyLogs : {}
            };
        } catch (e) {
            return createDefaultState();
        }
    }

    function save(state) {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
        } catch (e) {
            console.warn('StatsStore: Failed to save to localStorage', e);
        }
    }

    /**
     * Compute Daily Tactical IQ (scale 80 - 165) from a list of game logs.
     */
    function computeIqFromGames(games) {
        if (!games || games.length === 0) return 100;

        // Rolling last 10 games
        const recent = games.slice(-10);
        let totalAccuracy = 0;
        let brilliantCount = 0;
        let bestCount = 0;
        let blunderCount = 0;
        let inaccuracyCount = 0;
        let overtimeWins = 0;
        let totalMoves = 0;

        recent.forEach(g => {
            totalAccuracy += (typeof g.accuracy === 'number' ? g.accuracy : 75);
            brilliantCount += (g.brilliant || 0);
            bestCount += (g.best || 0);
            blunderCount += (g.blunder || 0);
            inaccuracyCount += (g.inaccuracy || 0);
            if (g.isOvertimeWin) overtimeWins++;
            totalMoves += Math.max(1, (g.brilliant || 0) + (g.best || 0) + (g.good || 0) + (g.inaccuracy || 0) + (g.blunder || 0));
        });

        const avgAccuracy = totalAccuracy / recent.length;
        const brilliantDensity = brilliantCount / totalMoves;
        const bestDensity = bestCount / totalMoves;
        const blunderPenalty = (blunderCount * 4.5 + inaccuracyCount * 1.5) / recent.length;
        const clutchBonus = overtimeWins * 3.5;

        // Base 80 + accuracy contribution (up to ~60) + tactical density + clutch bonus - blunder penalty
        const rawIq = 80 + (avgAccuracy * 0.58) + (brilliantDensity * 40) + (bestDensity * 12) + clutchBonus - blunderPenalty;
        return Math.max(80, Math.min(165, Math.round(rawIq)));
    }

    function calculateEloDelta(currentElo, opponentElo, outcome, isOvertimeWin) {
        const k = 32;
        const expected = 1 / (1 + Math.pow(10, (opponentElo - currentElo) / 400));
        const actual = outcome === 'win' ? 1 : (outcome === 'draw' ? 0.5 : 0);
        let delta = Math.round(k * (actual - expected));
        if (outcome === 'win' && isOvertimeWin) {
            delta = Math.max(delta, 12) * 2; // 2x ELO for overtime comeback win
        }
        return delta;
    }

    /**
     * Record a completed match and return updated stats snapshot.
     */
    function recordMatch(matchData) {
        const state = load();
        const today = getTodayKey();

        const {
            outcome = 'draw',
            reason = '',
            opponentElo = state.currentElo,
            accuracy = 80,
            brilliant = 0,
            best = 0,
            good = 0,
            inaccuracy = 0,
            blunder = 0,
            isOvertimeWin = false
        } = matchData;

        const eloDelta = calculateEloDelta(state.currentElo, opponentElo, outcome, isOvertimeWin);
        const newElo = Math.max(100, state.currentElo + eloDelta);

        state.currentElo = newElo;
        state.eloHistory.push(newElo);
        if (state.eloHistory.length > 30) {
            state.eloHistory = state.eloHistory.slice(-30);
        }

        state.gamesPlayed += 1;
        state.brilliantMoves += brilliant;

        if (outcome === 'win' && reason.toLowerCase().includes('checkmate')) {
            state.checkmates += 1;
        }
        if (outcome === 'win' && blunder === 0 && inaccuracy === 0) {
            state.flawlessGames += 1;
        }

        if (!state.dailyLogs[today]) {
            state.dailyLogs[today] = [];
        }

        state.dailyLogs[today].push({
            outcome,
            reason,
            accuracy,
            brilliant,
            best,
            good,
            inaccuracy,
            blunder,
            isOvertimeWin,
            eloAfter: newElo,
            timestamp: Date.now()
        });

        // Keep only last 14 days of logs to bound storage
        const dayKeys = Object.keys(state.dailyLogs).sort();
        if (dayKeys.length > 14) {
            dayKeys.slice(0, dayKeys.length - 14).forEach(k => delete state.dailyLogs[k]);
        }

        save(state);
        return getStats();
    }

    function getStats() {
        const state = load();
        const today = getTodayKey();
        const todayGames = state.dailyLogs[today] || [];

        const dailyIq = computeIqFromGames(todayGames);

        // Compute delta vs previous day or baseline 100
        const dayKeys = Object.keys(state.dailyLogs).filter(k => k < today).sort();
        let prevIq = 100;
        if (dayKeys.length > 0) {
            const prevGames = state.dailyLogs[dayKeys[dayKeys.length - 1]] || [];
            prevIq = computeIqFromGames(prevGames);
        }
        const iqDelta = todayGames.length > 0 ? (dailyIq - prevIq) : 0;

        const netEloDelta = state.currentElo - (state.eloHistory[0] || state.startingElo);

        return {
            currentElo: state.currentElo,
            netEloDelta,
            eloHistory: state.eloHistory,
            dailyIq,
            iqDelta,
            todayGamesCount: todayGames.length,
            checkmates: state.checkmates,
            flawlessGames: state.flawlessGames,
            brilliantMoves: state.brilliantMoves,
            gamesPlayed: state.gamesPlayed
        };
    }

    function hasProfile() {
        try {
            return !!localStorage.getItem(PROFILE_KEY);
        } catch (e) {
            return false;
        }
    }

    function getProfile() {
        try {
            const raw = localStorage.getItem(PROFILE_KEY);
            if (!raw) return null;
            return JSON.parse(raw);
        } catch (e) {
            return null;
        }
    }

    function getBracketName(elo) {
        if (elo < 500) return 'Beginner';
        if (elo < 1200) return 'Intermediate';
        if (elo < 1850) return 'Advanced';
        return 'GM';
    }

    function saveProfile({ displayName, bracketName, startingElo }) {
        const cleanName = (displayName || 'Player').trim().slice(0, 20) || 'Player';
        const elo = Number(startingElo) || DEFAULT_STARTING_ELO;
        const bracket = bracketName || getBracketName(elo);
        const profile = {
            displayName: cleanName,
            bracketName: bracket,
            startingElo: elo
        };
        try {
            localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
        } catch (e) {
            console.warn('StatsStore: Failed to save profile', e);
        }

        // Sync starting ELO if no games have been played yet
        const state = load();
        if (state.gamesPlayed === 0) {
            state.currentElo = elo;
            state.startingElo = elo;
            state.eloHistory = [elo];
            save(state);
        }
        return profile;
    }

    return {
        recordMatch,
        getStats,
        hasProfile,
        getProfile,
        saveProfile,
        getBracketName
    };
})();
