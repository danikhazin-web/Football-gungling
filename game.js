const GAME_BUILD_VERSION = '2026.12.06-v6';
const FIREBASE_DB_URL = 'https://football-juggling-default-rtdb.firebaseio.com';
const MAX_PARTICLES = 85;
const CYCLE_DAYS = 3;

const safeStorage = {
    get(key) {
        try { return localStorage.getItem(key); } catch { return null; }
    },
    set(key, val) {
        try { localStorage.setItem(key, val); return true; } catch { return false; }
    },
    remove(key) {
        try { localStorage.removeItem(key); } catch {}
    }
};

if (safeStorage.get('juggle_build_version') !== GAME_BUILD_VERSION) {
    safeStorage.set('juggle_build_version', GAME_BUILD_VERSION);
}

let deferredPrompt = null;

window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;
    const btn = document.getElementById('install-pwa-btn');
    if (btn) {
        btn.classList.remove('hidden');
        btn.classList.add('flex');
    }
});

async function installPWA() {
    if (!deferredPrompt) {
        openUpdateModal();
        return;
    }
    deferredPrompt.prompt();
    await deferredPrompt.userChoice;
    deferredPrompt = null;
    const btn = document.getElementById('install-pwa-btn');
    if (btn) {
        btn.classList.add('hidden');
        btn.classList.remove('flex');
    }
}

window.addEventListener('appinstalled', () => {
    const btn = document.getElementById('install-pwa-btn');
    if (btn) {
        btn.classList.add('hidden');
        btn.classList.remove('flex');
    }
});

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    window.addEventListener('load', async () => {
        try {
            const probe = await fetch('service-worker.js', { cache: 'no-store' });
            if (probe.ok) {
                const reg = await navigator.serviceWorker.register(`service-worker.js?v=${encodeURIComponent(GAME_BUILD_VERSION)}`);
                if (reg) reg.update().catch(() => {});
            }
        } catch {}
    });
}

let playerId = safeStorage.get('juggle_player_id');
if (!playerId) {
    playerId = 'p_' + Math.random().toString(36).slice(2, 10) + '_' + Date.now().toString(36);
    safeStorage.set('juggle_player_id', playerId);
}
let playerName = safeStorage.get('juggle_player_name') || '';

function safeParseJSON(key, fallback) {
    try { return JSON.parse(safeStorage.get(key) || 'null') ?? fallback; }
    catch { return fallback; }
}

function ensureUnlocked(arr, defId) {
    return Array.isArray(arr) && arr.includes(defId) ? arr : [defId];
}

const LEAGUES_DATA = [
    { id: 'street', icon: '🏙️', name: { he: 'מגרש שכונתי', en: 'Street Pitch', ru: 'Уличное поле', fr: 'Terrain Urbain' }, windForce: 0, bounceMult: 1.0, rain: false, night: false },
    { id: 'beach', icon: '🏖️', name: { he: 'חוף הים', en: 'Beach Arena', ru: 'Пляж', fr: 'Plage' }, windForce: 0.085, bounceMult: 1.02, rain: false, night: false },
    { id: 'rainy', icon: '🌧️', name: { he: 'מגרש גשום', en: 'Rainy Pitch', ru: 'Дождливое поле', fr: 'Pluie' }, windForce: 0.03, bounceMult: 1.12, rain: true, night: false },
    { id: 'champions_night', icon: '🏟️', name: { he: 'אצטדיון לילה', en: 'Night Stadium', ru: 'Ночной стадион', fr: 'Stade Nuit' }, windForce: 0, bounceMult: 1.05, rain: false, night: true }
];

const SPONSOR_CONTRACTS = [
    { id: 'no_wall_20', icon: '🧱', kind: 'no_wall', target: 20, reward: 40, label: { he: '20 הקפצות בלי קירות', en: '20 juggles without walls', ru: '20 без стен', fr: '20 sans murs' } },
    { id: 'targets_4', icon: '🎯', kind: 'targets_hit', target: 4, reward: 50, label: { he: 'פגע ב-4 מטרות בסבב', en: 'Hit 4 targets in run', ru: '4 цели за игру', fr: '4 cibles en partie' } },
    { id: 'combo_6', icon: '🔥', kind: 'combo_reach', target: 6, reward: 55, label: { he: 'הגע לקומבו x6', en: 'Reach x6 combo', ru: 'Комбо x6', fr: 'Combo x6' } }
];

const CYCLE_THEMES = [
    {
        id: 'targets_rush', coinMult: 1.25,
        badge: { he: '🎯 סבב מטרות ושרשרת', en: '🎯 Target & Chain Cycle', ru: '🎯 Цикл целей', fr: '🎯 Cycle Cibles' },
        desc: { he: 'מטרות מופיעות מהר יותר ותגמול מטבעות מוגבר בסולו', en: 'Faster target spawns & boosted solo coin rewards', ru: 'Больше целей и монет в соло', fr: 'Cibles rapides et plus de pièces' }
    },
    {
        id: 'sweep_turbo', coinMult: 1.2,
        badge: { he: '⚡ סבב סוויפ וקומבו', en: '⚡ Sweep & Combo Cycle', ru: '⚡ Цикл свайпа', fr: '⚡ Cycle Sweep' },
        desc: { he: 'דגש על בעיטות סוויפ, קשת כיוון וטעינת אוברדרייב מהירה', en: 'Focus on sweep kicks, aim arc & fast overdrive charge', ru: 'Упор на кручёные удары и заряд', fr: 'Focus sweep, arc et charge rapide' }
    },
    {
        id: 'duel_clash', coinMult: 1.3,
        badge: { he: '⚔️ סבב דו-קרב וטורניר', en: '⚔️ Duel & Cup Cycle', ru: '⚔️ Цикл дуэлей', fr: '⚔️ Cycle Duels' },
        desc: { he: 'בוסים חדים יותר ובונוס מטבעות מוגדל על ניצחונות וקאמבקים', en: 'Sharper bosses & extra coins on wins and comebacks', ru: 'Сильнее боссы и больше монет', fr: 'Boss plus vifs et bonus victoires' }
    }
];

function getCycleInfo(nowMs = Date.now()) {
    const cycleMs = CYCLE_DAYS * 86400000;
    const cycleIndex = Math.floor(nowMs / cycleMs);
    const nextChangeMs = (cycleIndex + 1) * cycleMs;
    const remMs = Math.max(0, nextChangeMs - nowMs);
    const daysLeft = Math.max(1, Math.ceil(remMs / 86400000));
    const hoursLeft = Math.max(1, Math.ceil(remMs / 3600000));
    const theme = CYCLE_THEMES[Math.abs(cycleIndex) % CYCLE_THEMES.length];
    return { cycleNumber: cycleIndex + 1, daysLeft, hoursLeft, theme };
}

let coins = Math.max(0, Number(safeStorage.get('juggle_coins')) || 0);
let activeLeague = safeStorage.get('juggle_active_league') || 'street';
let activeSponsorId = safeStorage.get('juggle_active_sponsor') || 'no_wall_20';
let activeClub = safeStorage.get('juggle_active_club') || 'classic_club';
let activeSkin = safeStorage.get('juggle_active_skin') || 'classic';
let activePaddle = safeStorage.get('juggle_active_paddle') || 'emerald_classic';
let activeFx = safeStorage.get('juggle_active_fx') || 'sparks_fx';
let activeStadium = safeStorage.get('juggle_active_stadium') || 'night_pro';
let activeSong = safeStorage.get('juggle_active_song') || 'none';

let unlockedClubs = ensureUnlocked(safeParseJSON('juggle_unlocked_clubs', ['classic_club']), 'classic_club');
let unlockedSkins = ensureUnlocked(safeParseJSON('juggle_unlocked_skins', ['classic']), 'classic');
let unlockedPaddles = ensureUnlocked(safeParseJSON('juggle_unlocked_paddles', ['emerald_classic']), 'emerald_classic');
let unlockedFx = ensureUnlocked(safeParseJSON('juggle_unlocked_fx', ['sparks_fx']), 'sparks_fx');
let unlockedStadiums = ensureUnlocked(safeParseJSON('juggle_unlocked_stadiums', ['night_pro']), 'night_pro');
let unlockedSongs = ensureUnlocked(safeParseJSON('juggle_unlocked_songs', ['none']), 'none');

const rawUpgrades = safeParseJSON('juggle_upgrades', {});
let upgrades = {
    paddleWidth: Math.min(5, Math.max(0, Number(rawUpgrades.paddleWidth) || 0)),
    sweepPower: Math.min(5, Math.max(0, Number(rawUpgrades.sweepPower) || 0)),
    controlFocus: Math.min(5, Math.max(0, Number(rawUpgrades.controlFocus) || 0))
};

const rawCareer = safeParseJSON('juggle_career_stats', {});
let careerStats = {
    totalJuggles: Number(rawCareer.totalJuggles) || 0,
    duelWins: Number(rawCareer.duelWins) || 0,
    tourneyTrophies: Number(rawCareer.tourneyTrophies) || 0,
    bestCombo: Number(rawCareer.bestCombo) || 0
};

const rawPass = safeParseJSON('juggle_season_pass', {});
let seasonPass = {
    xp: Math.max(0, Number(rawPass.xp) || 0),
    claimedTiers: Array.isArray(rawPass.claimedTiers) ? rawPass.claimedTiers.map(Number) : []
};

const rawSeries = safeParseJSON('juggle_series_quest', {});
let seriesQuest = {
    tier: Math.max(1, Number(rawSeries.tier) || 1),
    step: Math.min(2, Math.max(0, Number(rawSeries.step) || 0)),
    progress: Number(rawSeries.progress) || 0,
    claimedSteps: Array.isArray(rawSeries.claimedSteps)
        ? [0, 1, 2].map(i => Boolean(rawSeries.claimedSteps[i]))
        : [false, false, false]
};

function getWeekKey() {
    const d = new Date();
    const dayNum = d.getUTCDay() || 7;
    d.setUTCDate(d.getUTCDate() + 4 - dayNum);
    const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
    const weekNo = Math.ceil((((d - yearStart) / 86400000) + 1) / 7);
    return `${d.getUTCFullYear()}-W${weekNo}`;
}

let weeklyQuest = safeParseJSON('juggle_weekly_quest', null);
function syncWeeklyQuest() {
    const wk = getWeekKey();
    if (!weeklyQuest || weeklyQuest.weekKey !== wk) {
        weeklyQuest = { weekKey: wk, target: 150, progress: 0, reward: 95, claimed: false };
    }
}

let recentRuns = Array.isArray(safeParseJSON('juggle_recent_runs', [])) ? safeParseJSON('juggle_recent_runs', []) : [];
let streakData = safeParseJSON('juggle_streak_data', { count: 1, lastDate: '' });
let dailyChallenge = safeParseJSON('juggle_daily_challenge', null);

let sponsorProgress = 0;
let sponsorBroken = false;
let sponsorClaimedInRun = false;

let secretStats = safeParseJSON('juggle_secret_stats', {
    wallBouncesInRun: 0,
    maxWallBounceStreak: 0,
    bombClutchSurvived: false
});

function addSeasonXP(amount) {
    seasonPass.xp = (Number(seasonPass.xp) || 0) + Math.max(0, Math.round(amount));
}

function getSeasonTierInfo() {
    const xpPerTier = 120;
    const maxTier = 10;
    const unlockedTier = Math.min(maxTier, Math.floor((seasonPass.xp || 0) / xpPerTier));
    const currentTierXp = (seasonPass.xp || 0) % xpPerTier;
    return { xpPerTier, maxTier, unlockedTier, currentTierXp, totalXp: seasonPass.xp || 0 };
}

function claimSeasonTier(tierNum) {
    const info = getSeasonTierInfo();
    if (tierNum < 1 || tierNum > info.unlockedTier) return;
    if (seasonPass.claimedTiers.includes(tierNum)) return;
    seasonPass.claimedTiers.push(tierNum);
    const reward = tierNum * 25 + 25;
    coins += reward;
    saveGameData();
    renderDailyAndStats();
}

function getActiveLeagueObj() {
    return LEAGUES_DATA.find(l => l.id === activeLeague) || LEAGUES_DATA[0];
}

function getActiveSponsorObj() {
    return SPONSOR_CONTRACTS.find(s => s.id === activeSponsorId) || SPONSOR_CONTRACTS[0];
}

function cycleLeague() {
    const idx = LEAGUES_DATA.findIndex(l => l.id === activeLeague);
    activeLeague = LEAGUES_DATA[(idx + 1) % LEAGUES_DATA.length].id;
    saveGameData();
    updateMenuRecordsStrip();
    if (gameRunning) updateWeatherState();
}

function cycleSponsorContract() {
    const idx = SPONSOR_CONTRACTS.findIndex(s => s.id === activeSponsorId);
    activeSponsorId = SPONSOR_CONTRACTS[(idx + 1) % SPONSOR_CONTRACTS.length].id;
    saveGameData();
    updateMenuRecordsStrip();
    updateSponsorHudUI();
}

function getPlayerTitleLabel() {
    const best = Number(personalBest) || 0;
    const titles = best >= 180
        ? { he: 'מלך המגרש', en: 'Arena King', ru: 'Король арены', fr: 'Roi de l’arène' }
        : best >= 100
        ? { he: 'אשף טכני', en: 'Tech Wizard', ru: 'Мастер техники', fr: 'As technique' }
        : best >= 45
        ? { he: 'שחקן ליגה', en: 'League Star', ru: 'Игрок лиги', fr: 'Joueur de ligue' }
        : { he: 'חובב הקפצות', en: 'Juggler', ru: 'Новичок', fr: 'Jongleur' };
    return titles[lang] || titles.en;
}

function getActiveClubObj() {
    return clubsData.find(c => c.id === activeClub) || clubsData[0];
}

function dateKeyOffset(daysAgo = 0) {
    const d = new Date(Date.now() - daysAgo * 86400000);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function buildDailyForDate(dateKey) {
    const cyc = getCycleInfo();
    const scale = 1 + Math.min(0.6, (cyc.cycleNumber % 5) * 0.1);
    const templates = [
        { type: 'juggles', target: Math.round(30 * scale), reward: 45, label: { he: 'בצע {n} הקפצות היום', en: 'Do {n} juggles today', ru: 'Сделай {n} набиваний', fr: 'Fais {n} jonglages' } },
        { type: 'score', target: Math.round(40 * scale), reward: 55, label: { he: 'הגע ל-{n} נקודות בריצת סולו', en: 'Reach {n} score in Solo', ru: 'Набери {n} очков в соло', fr: 'Atteins {n} pts en solo' } },
        { type: 'duel_win', target: 1, reward: 50, label: { he: 'נצח קרב אחד (1 נגד 1 או טורניר)', en: 'Win 1 duel or tournament match', ru: 'Выиграй 1 дуэль', fr: 'Gagne 1 duel' } }
    ];
    let hash = 0;
    for (let i = 0; i < dateKey.length; i++) hash = (hash * 31 + dateKey.charCodeAt(i)) % 10000;
    const tpl = templates[hash % templates.length];
    return { dateKey, ...tpl, progress: 0, claimed: false };
}

function syncDailyAndStreak() {
    syncWeeklyQuest();
    const today = dateKeyOffset(0);
    const yesterday = dateKeyOffset(1);
    if (!streakData || typeof streakData !== 'object') {
        streakData = { count: 1, lastDate: today };
    } else if (streakData.lastDate !== today) {
        streakData.count = streakData.lastDate === yesterday ? (Number(streakData.count) || 1) + 1 : 1;
        streakData.lastDate = today;
    }
    if (!dailyChallenge || dailyChallenge.dateKey !== today) {
        dailyChallenge = buildDailyForDate(today);
    }
}

function updateDailyProgress(type, amountOrVal, isAbsolute = false) {
    syncDailyAndStreak();
    if (type === 'juggles') {
        addSeasonXP(Number(amountOrVal) || 1);
        if (weeklyQuest && !weeklyQuest.claimed) {
            weeklyQuest.progress = (Number(weeklyQuest.progress) || 0) + (Number(amountOrVal) || 0);
        }
    } else if (type === 'duel_win') {
        addSeasonXP(35);
    }
    if (!dailyChallenge || dailyChallenge.type !== type || dailyChallenge.claimed) return;
    dailyChallenge.progress = isAbsolute
        ? Math.max(Number(dailyChallenge.progress) || 0, Number(amountOrVal) || 0)
        : (Number(dailyChallenge.progress) || 0) + (Number(amountOrVal) || 0);
}

let totalPurchasesCount = Math.max(0, Number(safeStorage.get('juggle_total_purchases')) || 0);
let achievements = safeParseJSON('juggle_achievements', {
    juggles_50: { progress: 0, target: 50, reward: 20, claimed: false, secret: false },
    shop_2: { progress: 0, target: 2, reward: 25, claimed: false, secret: false },
    score_100: { progress: 0, target: 100, reward: 40, claimed: false, secret: false },
    secret_wall_5: { progress: 0, target: 5, reward: 45, claimed: false, secret: true },
    secret_bomb_clutch: { progress: 0, target: 1, reward: 50, claimed: false, secret: true }
});

let personalBest = Math.max(0, Number(safeStorage.get('juggle_personal_best')) || 0);
let topGlobalScore = Math.max(0, Number(safeStorage.get('juggle_top_global_score')) || 0);
let bestDifficulty = safeStorage.get('juggle_best_diff') || 'medium';
const rawDiffBests = safeParseJSON('juggle_diff_bests', {});
let diffBests = {
    easy: Number(rawDiffBests.easy) || 0,
    medium: Number(rawDiffBests.medium) || 0,
    hard: Number(rawDiffBests.hard) || 0
};
const maxDiffBest = Math.max(diffBests.easy, diffBests.medium, diffBests.hard);
if (maxDiffBest > personalBest) {
    personalBest = maxDiffBest;
    safeStorage.set('juggle_personal_best', String(personalBest));
}

function syncAchievementProgress() {
    const itemPurchases = [unlockedClubs, unlockedSkins, unlockedPaddles, unlockedFx, unlockedStadiums, unlockedSongs]
        .reduce((acc, list) => acc + Math.max(0, list.length - 1), 0);
    const upgradePurchases = (upgrades.paddleWidth || 0) + (upgrades.sweepPower || 0) + (upgrades.controlFocus || 0);
    totalPurchasesCount = itemPurchases + upgradePurchases;
    achievements.shop_2 = achievements.shop_2 || { progress: 0, target: 2, reward: 25, claimed: false, secret: false };
    achievements.juggles_50 = achievements.juggles_50 || { progress: 0, target: 50, reward: 20, claimed: false, secret: false };
    achievements.score_100 = achievements.score_100 || { progress: 0, target: 100, reward: 40, claimed: false, secret: false };
    achievements.secret_wall_5 = achievements.secret_wall_5 || { progress: 0, target: 5, reward: 45, claimed: false, secret: true };
    achievements.secret_bomb_clutch = achievements.secret_bomb_clutch || { progress: 0, target: 1, reward: 50, claimed: false, secret: true };

    achievements.shop_2.progress = totalPurchasesCount;
    achievements.juggles_50.progress = Math.max(Number(achievements.juggles_50.progress) || 0, careerStats.totalJuggles);
    achievements.score_100.progress = Math.max(Number(achievements.score_100.progress) || 0, personalBest);
    achievements.secret_wall_5.progress = Math.max(Number(achievements.secret_wall_5.progress) || 0, secretStats.maxWallBounceStreak || 0);
    achievements.secret_bomb_clutch.progress = Math.max(Number(achievements.secret_bomb_clutch.progress) || 0, secretStats.bombClutchSurvived ? 1 : 0);
}

let difficulty = ['easy', 'medium', 'hard'].includes(safeStorage.get('juggle_difficulty'))
    ? safeStorage.get('juggle_difficulty') : 'medium';
let lang = ['he', 'en', 'ru', 'fr'].includes(safeStorage.get('juggle_lang'))
    ? safeStorage.get('juggle_lang') : 'he';

const STAGE_DEFS = [
    { lvl: 1, minScore: 0, mod: 'warmup', pill: { he: '⚽ חימום', en: '⚽ Warmup', ru: '⚽ Разминка', fr: '⚽ Échauffement' }, title: { he: 'חימום באצטדיון', en: 'Stadium Warmup', ru: 'Разминка', fr: 'Échauffement' } },
    { lvl: 2, minScore: 14, mod: 'chain_gold', pill: { he: '🔗 מטרות שרשרת', en: '🔗 Chain Targets', ru: '🔗 Цепочка целей', fr: '🔗 Cibles Chaîne' }, title: { he: 'מטרות שרשרת וזהב', en: 'Chain & Gold Targets', ru: 'Цепочка и золото', fr: 'Chaîne et Or' } },
    { lvl: 3, minScore: 30, mod: 'double_targets', pill: { he: '🎯 2 מטרות', en: '🎯 2 Targets', ru: '🎯 2 цели', fr: '🎯 2 Cibles' }, title: { he: 'כפול מטרות במגרש', en: 'Double Targets', ru: 'Двойные цели', fr: 'Doubles Cibles' } },
    { lvl: 4, minScore: 48, mod: 'crosswind', pill: { he: '💨 רוח צד', en: '💨 Crosswind', ru: '💨 Боковой ветер', fr: '💨 Vent Latéral' }, title: { he: 'רוח צד במגרש', en: 'Crosswind Arena', ru: 'Боковой ветер', fr: 'Vent Latéral' } },
    { lvl: 5, minScore: 68, mod: 'moving_barrier', pill: { he: '🟣 מחסום נע', en: '🟣 Moving Barrier', ru: '🟣 Барьер', fr: '🟣 Barrière Mobile' }, title: { he: 'מחסום מרכזי נע', en: 'Center Moving Barrier', ru: 'Подвижный барьер', fr: 'Barrière Centrale' } },
    { lvl: 6, minScore: 90, mod: 'turbo_gate', pill: { he: '🥅 שער טורבו', en: '🥅 Turbo Gate', ru: '🥅 Турбо-ворота', fr: '🥅 Porte Turbo' }, title: { he: 'שער בונוס מהיר', en: 'Fast Bonus Gate', ru: 'Быстрые ворота', fr: 'Porte Bonus Rapide' } },
    { lvl: 7, minScore: 115, mod: 'dual_balls', pill: { he: '⚽⚽ 2 כדורים', en: '⚽⚽ Dual Balls', ru: '⚽⚽ 2 мяча', fr: '⚽⚽ 2 Ballons' }, title: { he: 'טירוף כפול כדורים', en: 'Dual Ball Madness', ru: 'Два мяча', fr: 'Folie Deux Ballons' } },
    { lvl: 8, minScore: 145, mod: 'sprint_targets', pill: { he: '⚡ מטרות ספרינט', en: '⚡ Sprint Targets', ru: '⚡ Спринт-цели', fr: '⚡ Cibles Sprint' }, title: { he: 'מטרות ספרינט כפולות', en: 'Sprint Double Targets', ru: 'Спринт-цели', fr: 'Cibles Sprint' } },
    { lvl: 9, minScore: 180, mod: 'storm_barrier', pill: { he: '🌪️ סערה + מחסום', en: '🌪️ Storm + Barrier', ru: '🌪️ Шторм + барьер', fr: '🌪️ Tempête + Barrière' }, title: { he: 'סערה טקטית', en: 'Tactical Storm', ru: 'Тактический шторм', fr: 'Tempête Tactique' } },
    { lvl: 10, minScore: 220, mod: 'champions_finale', pill: { he: '👑 גמר האלופים', en: '👑 Champions Finale', ru: '👑 Финал чемпионов', fr: '👑 Finale Champions' }, title: { he: 'גמר האלופים', en: 'Champions Finale', ru: 'Финал чемпионов', fr: 'Finale Champions' } }
];

function computeLevelFromScore(pts) {
    const p = Number(pts) || 0;
    let lvl = 1;
    for (const st of STAGE_DEFS) {
        if (p >= st.minScore) lvl = st.lvl;
    }
    if (p >= 260) lvl = 10 + Math.floor((p - 220) / 45);
    return lvl;
}

function getCurrentStageDef() {
    const cycShift = (getCycleInfo().cycleNumber - 1) % STAGE_DEFS.length;
    const idx = (Math.max(1, currentLevel) - 1 + cycShift) % STAGE_DEFS.length;
    return STAGE_DEFS[idx];
}

function getNextStageThreshold(lvl) {
    const nextDef = STAGE_DEFS.find(s => s.lvl === lvl + 1);
    if (nextDef) return { targetScore: nextDef.minScore, nextLvl: nextDef.lvl };
    const base = 220 + (Math.max(10, lvl) - 10 + 1) * 45;
    return { targetScore: base, nextLvl: lvl + 1 };
}

function getSeriesStepDefinition(stepIdx, tier = 1) {
    const tMult = 1 + (Math.max(1, tier) - 1) * 0.45;
    const rMult = 1 + (Math.max(1, tier) - 1) * 0.25;
    const steps = [
        { target: Math.round(35 * tMult), reward: Math.round(35 * rMult), label: { he: 'שלב 1: צבור {n} הקפצות', en: 'Step 1: {n} juggles', ru: 'Шаг 1: {n} набиваний', fr: 'Étape 1 : {n} jonglages' } },
        { target: Math.max(2, Math.round(2 * tMult)), reward: Math.round(60 * rMult), label: { he: 'שלב 2: נצח {n} קרבות', en: 'Step 2: Win {n} duels', ru: 'Шаг 2: {n} побед', fr: 'Étape 2 : {n} victoires' } },
        { target: Math.min(12, Math.round(7 + (tier - 1) * 1.5)), reward: Math.round(100 * rMult), label: { he: 'שלב 3: הגע לקומבו x{n}', en: 'Step 3: Reach x{n} combo', ru: 'Шаг 3: Комбо x{n}', fr: 'Étape 3 : Combo x{n}' } }
    ];
    return steps[Math.min(2, Math.max(0, Number(stepIdx) || 0))];
}

function syncSeriesQuestProgress() {
    const sIdx = Math.min(2, Math.max(0, Number(seriesQuest.step) || 0));
    seriesQuest.progress = sIdx === 0 ? careerStats.totalJuggles : sIdx === 1 ? careerStats.duelWins : careerStats.bestCombo;
}

function claimSeriesStep() {
    syncSeriesQuestProgress();
    const sIdx = Math.min(2, Math.max(0, Number(seriesQuest.step) || 0));
    const tier = Math.max(1, Number(seriesQuest.tier) || 1);
    const sDef = getSeriesStepDefinition(sIdx, tier);
    if (seriesQuest.claimedSteps[sIdx] || seriesQuest.progress < sDef.target) return;
    seriesQuest.claimedSteps[sIdx] = true;
    coins += sDef.reward;
    if (sIdx < 2) seriesQuest.step = sIdx + 1;
    else {
        seriesQuest.tier = tier + 1;
        seriesQuest.step = 0;
        seriesQuest.claimedSteps = [false, false, false];
    }
    syncSeriesQuestProgress();
    saveGameData();
    renderDailyAndStats();
}

