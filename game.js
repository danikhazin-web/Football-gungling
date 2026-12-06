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

const translations = {
    he: {
        subtitle: "מלא את מד הלהט, שדרג יכולות ושבור שיאים!",
        soloTitle: "שבירת שיא (סולו)", soloDesc: "10 שלבים, בעיטות תזמון ודקת דרמה x2",
        bombTitle: "כדור פצצה (הישרדות)", bombDesc: "כל הקפצה מוסיפה זמן לפצצה — אל תיתן לה להתפוצץ!",
        practiceTitle: "אימון חופשי", practiceDesc: "וולה, צ'יפ, הקשתה ומטרות בלי שעון",
        pvpTitle: "1 נגד 1 + בוסים", pvpDesc: "קרב מול בוסים",
        tourneyTitle: "טורניר אלופים", tourneyDesc: "רבע, חצי וגמר",
        menu: "תפריט", tap: "סוויפ = בעיטה חזקה • עדין = צ'יפ • מעל מחסום = הקשתה",
        installBtn: "התקן", updateBtn: "עדכון", navAchieve: "יעדים וסזון פאס", navLeaderboard: "טבלת שיאים", navShop: "חנות ואימונים",
        lbTitle: "טבלת שיאים עולמית", lbBest: "השיא האישי שלך:", lbSave: "שמור שם",
        lbNamePlaceholder: "הכנס שם לתצוגה...", lbRankPrefix: "הדירוג שלך:",
        lbConnectError: "לא ניתן להתחבר לטבלה כרגע — השיאים המקומיים מוצגים",
        shopTitle: "חנות ואימונים", tabUpgrades: "אימונים", tabClubs: "מועדונים", tabSkins: "כדורים", tabPaddles: "פאדלים", tabFx: "אפקטים", tabStadiums: "אצטדיונים", tabSongs: "מוזיקה",
        achieveTitle: "יעדים וסזון פאס", achievementsSectionTitle: "הישגים והישגים סודיים",
        gameOver: "המשחק נגמר!", timeUp: "הזמן נגמר!", bombExploded: "💣 הכדור התפוצץ!",
        duelWon: "ניצחת בדו-קרב!", duelLost: "הבוס ניצח!", tourneyWon: "אלוף הטורניר!",
        tourneyStages: ["רבע גמר", "חצי גמר", "גמר"],
        scoreTxt: "נקודות", bestTxt: "השיא שלי", myBestLbl: "השיא שלי: ", top1Lbl: "שיא ראשון: ",
        liveBestPrefix: "השיא שלי: ", newRecordLive: "👑 שיא אישי חדש!",
        nearMissMsg: "כמעט שברת שיא! היית במרחק {diff} נקודות בלבד!",
        retry: "שחק שוב", shareBtn: "שתף כרטיס שיא", sharedCopied: "כרטיס השיא הועתק ללוח",
        buy: "שדרג / קנה", equip: "בחר", equipped: "נבחר", maxed: "מקסימום ★", claim: "אסוף פרס", claimed: "נאסף ✓", inProgress: "בתהליך",
        notEnoughCoins: "אין מספיק מטבעות לרכישה זו",
        diffEasy: "קל", diffMedium: "בינוני", diffHard: "קשה",
        levelPrefix: "שלב", practiceBadge: "🏋️ אימון", bombBadge: "💣 פצצה", chargeLbl: "מד להט",
        overdriveLbl: "🔥 אוברדרייב", hotMinuteLbl: "🔥 FEVER",
        weatherRain: "🌧️ גשם (קפיצה חדה)", weatherWind: "🌬️ רוח צד",
        mJuggles: "השלם {n} הקפצות", mTargets: "פגע ב-{n} מטרות", mCombo: "הגע לקומבו x{n}",
        duelMission: "בוס {botName} [{tag}] • {p}-{b} (יעד {goal}) • הקפצות {j}",
        botStyles: { technical: "הקוסם", aggressive: "המסתער", guardian: "השוער" },
        cyclePill: "🔄 סבב #{c} • משתנה בעוד {d} ימים",
        cycleBoxTitle: "רוטציית סבב #{c} (מתחלף כל {days} ימים)",
        cycleNextIn: "מתחלף בעוד {d} ימים ({h} שעות)",
        seasonPassTitle: "🎟️ סזון פאס (XP: {xp})",
        dailyTitle: "אתגר יומי מתחדש", weeklyTitle: "משימה שבועית (150 הקפצות)", seriesTitle: "סדרת משימות מתגלגלת (דרגה {t})", streakLbl: "רצף", dailyProgLbl: "אתגר יומי",
        runJugglesLbl: "הקפצות", runComboLbl: "קומבו שיא",
        statJuggles: "הקפצות", statDuels: "ניצחונות", statTrophies: "גביעים", statCombo: "קומבו שיא",
        recentRunsTitle: "ריצות אחרונות", noRecentRuns: "אין עדיין ריצות שמורות",
        pauseTitle: "המשחק מושהה", resumeBtn: "המשך משחק", pauseMenuBtn: "חזרה לתפריט",
        levelUpPhrases: ["שלב {lvl} נפתח!", "אתגר חדש! שלב {lvl}", "קצב עולה! שלב {lvl}", "שליטה מלאה! שלב {lvl}"],
        stageNextLbl: "לשלב {lvl}: {pts} נק'",
        stageTaskLbl: "יעד שלב: {cur}/{target} • +3 🪙",
        nearTargetMsg: "✨ קרוב מאוד!"
    },
    en: {
        subtitle: "Charge fever, train skills & break records!",
        soloTitle: "High Score (Solo)", soloDesc: "10 stages, timed kicks & x2 final drama",
        bombTitle: "Bomb Ball Survival", bombDesc: "Every juggle adds bomb time — don't let it blow!",
        practiceTitle: "Free Practice", practiceDesc: "Volley, chip, lob & targets with no timer",
        pvpTitle: "1v1 + Bosses", pvpDesc: "Boss battles",
        tourneyTitle: "Champions Cup", tourneyDesc: "QF, SF & Final",
        menu: "Menu", tap: "Swipe = Power • Soft = Chip • Over barrier = Lob",
        installBtn: "Install", updateBtn: "Update", navAchieve: "Goals & Pass", navLeaderboard: "Leaderboard", navShop: "Shop & Train",
        lbTitle: "Global Leaderboard", lbBest: "Your personal best:", lbSave: "Save Name",
        lbNamePlaceholder: "Enter display name...", lbRankPrefix: "Your rank:",
        lbConnectError: "Leaderboard unreachable — showing local records",
        shopTitle: "Shop & Training", tabUpgrades: "Training", tabClubs: "Clubs", tabSkins: "Balls", tabPaddles: "Paddles", tabFx: "Hit-FX", tabStadiums: "Stadiums", tabSongs: "Music",
        achieveTitle: "Goals & Season Pass", achievementsSectionTitle: "Achievements & Secret Awards",
        gameOver: "Game Over!", timeUp: "Time's Up!", bombExploded: "💣 Bomb Exploded!",
        duelWon: "Boss Defeated!", duelLost: "Boss Won!", tourneyWon: "Tournament Champion!",
        tourneyStages: ["Quarterfinal", "Semifinal", "Final"],
        scoreTxt: "Score", bestTxt: "Best", myBestLbl: "My Best: ", top1Lbl: "Top #1: ",
        liveBestPrefix: "My Best: ", newRecordLive: "👑 NEW RECORD!",
        nearMissMsg: "So close! Only {diff} pts away from your record!",
        retry: "Play Again", shareBtn: "Share Score Card", sharedCopied: "Score card copied",
        buy: "Train / Buy", equip: "Equip", equipped: "Equipped", maxed: "MAX ★", claim: "Claim", claimed: "Claimed ✓", inProgress: "In Progress",
        notEnoughCoins: "Not enough coins",
        diffEasy: "Easy", diffMedium: "Medium", diffHard: "Hard",
        levelPrefix: "Stage", practiceBadge: "🏋️ Practice", bombBadge: "💣 Bomb", chargeLbl: "Fever Meter",
        overdriveLbl: "🔥 OVERDRIVE", hotMinuteLbl: "🔥 FEVER",
        weatherRain: "🌧️ Rain (Snappy bounce)", weatherWind: "🌬️ Crosswind",
        mJuggles: "Do {n} juggles", mTargets: "Hit {n} targets", mCombo: "Reach x{n} combo",
        duelMission: "Boss {botName} [{tag}] • {p}-{b} (Goal {goal}) • Juggles {j}",
        botStyles: { technical: "Trickster", aggressive: "Blitzer", guardian: "Keeper" },
        cyclePill: "🔄 Cycle #{c} • Rotates in {d}d",
        cycleBoxTitle: "Cycle #{c} Rotation (Every {days} days)",
        cycleNextIn: "Rotates in {d}d ({h}h)",
        seasonPassTitle: "🎟️ Season Pass (XP: {xp})",
        dailyTitle: "Daily Challenge", weeklyTitle: "Weekly Quest (150 Juggles)", seriesTitle: "Rolling Quest Series (Tier {t})", streakLbl: "Streak", dailyProgLbl: "Daily",
        runJugglesLbl: "Juggles", runComboLbl: "Best Combo",
        statJuggles: "Juggles", statDuels: "Wins", statTrophies: "Trophies", statCombo: "Max Combo",
        recentRunsTitle: "Recent Runs", noRecentRuns: "No recent runs yet",
        pauseTitle: "Game Paused", resumeBtn: "Resume", pauseMenuBtn: "Main Menu",
        levelUpPhrases: ["Stage {lvl} Unlocked!", "New Twist! Stage {lvl}", "Pace Up! Stage {lvl}", "In Control! Stage {lvl}"],
        stageNextLbl: "Stage {lvl}: {pts} pts",
        stageTaskLbl: "Stage Task: {cur}/{target} • +3 🪙",
        nearTargetMsg: "✨ Close!"
    },
    ru: {
        subtitle: "Заряжай шкалу, тренируйся и бей рекорды!",
        soloTitle: "Рекорд (Соло)", soloDesc: "10 этапов и финал x2",
        bombTitle: "Мяч-бомба", bombDesc: "Каждый удар продлевает таймер бомбы!",
        practiceTitle: "Тренировка", practiceDesc: "Без таймера и ограничений",
        pvpTitle: "1 на 1 + Боссы", pvpDesc: "Бои с боссами",
        tourneyTitle: "Турнир", tourneyDesc: "1/4, 1/2 и финал",
        menu: "Меню", tap: "Свайп = мощь • Мягко = чип • Над барьером = навес",
        installBtn: "Установить", updateBtn: "Обновить", navAchieve: "Цели и Pass", navLeaderboard: "Рекорды", navShop: "Магазин",
        lbTitle: "Мировой рейтинг", lbBest: "Ваш рекорд:", lbSave: "Сохранить",
        lbNamePlaceholder: "Введите имя...", lbRankPrefix: "Ваше место:",
        lbConnectError: "Таблица недоступна — локальные рекорды",
        shopTitle: "Магазин и тренировка", tabUpgrades: "Тренировки", tabClubs: "Клубы", tabSkins: "Мячи", tabPaddles: "Ракетки", tabFx: "Эффекты", tabStadiums: "Стадионы", tabSongs: "Музыка",
        achieveTitle: "Цели и Season Pass", achievementsSectionTitle: "Достижения и секреты",
        gameOver: "Игра окончена!", timeUp: "Время вышло!", bombExploded: "💣 Бомба взорвалась!",
        duelWon: "Босс побеждён!", duelLost: "Босс победил!", tourneyWon: "Чемпион турнира!",
        tourneyStages: ["1/4 финала", "1/2 финала", "Финал"],
        scoreTxt: "Очки", bestTxt: "Рекорд", myBestLbl: "Рекорд: ", top1Lbl: "Топ #1: ",
        liveBestPrefix: "Рекорд: ", newRecordLive: "👑 НОВЫЙ РЕКОРД!",
        nearMissMsg: "Почти рекорд! Всего {diff} очк.!",
        retry: "Играть снова", shareBtn: "Карточка рекорда", sharedCopied: "Скопировано",
        buy: "Улучшить / Купить", equip: "Выбрать", equipped: "Выбрано", maxed: "МАКС ★", claim: "Забрать", claimed: "Получено ✓", inProgress: "В процессе",
        notEnoughCoins: "Недостаточно монет",
        diffEasy: "Лёгкий", diffMedium: "Средний", diffHard: "Сложный",
        levelPrefix: "Этап", practiceBadge: "🏋️ Тренировка", bombBadge: "💣 Бомба", chargeLbl: "Шкала FEVER",
        overdriveLbl: "🔥 ОВЕРДРАЙВ", hotMinuteLbl: "🔥 FEVER",
        weatherRain: "🌧️ Дождь", weatherWind: "🌬️ Боковой ветер",
        mJuggles: "Сделай {n} набиваний", mTargets: "Попади в {n} целей", mCombo: "Комбо x{n}",
        duelMission: "Босс {botName} [{tag}] • {p}-{b} (Цель {goal}) • Набиваний {j}",
        botStyles: { technical: "Маг", aggressive: "Штурм", guardian: "Страж" },
        cyclePill: "🔄 Цикл #{c} • Через {d} д.",
        cycleBoxTitle: "Ротация цикла #{c} (каждые {days} д.)",
        cycleNextIn: "Смена через {d} д. ({h} ч.)",
        seasonPassTitle: "🎟️ Season Pass (XP: {xp})",
        dailyTitle: "Задание дня", weeklyTitle: "Недельное задание (150)", seriesTitle: "Серия заданий (Ур. {t})", streakLbl: "Серия", dailyProgLbl: "День",
        runJugglesLbl: "Набиваний", runComboLbl: "Макс. комбо",
        statJuggles: "Набиваний", statDuels: "Побед", statTrophies: "Кубков", statCombo: "Макс. комбо",
        recentRunsTitle: "Последние игры", noRecentRuns: "Пока нет игр",
        pauseTitle: "Пауза", resumeBtn: "Продолжить", pauseMenuBtn: "В меню",
        levelUpPhrases: ["Этап {lvl}!", "Новый поворот! Этап {lvl}", "Темп растёт! Этап {lvl}", "Полный контроль! Этап {lvl}"],
        stageNextLbl: "Этап {lvl}: {pts} очк.",
        stageTaskLbl: "Задача: {cur}/{target} • +3 🪙",
        nearTargetMsg: "✨ Рядом!"
    },
    fr: {
        subtitle: "Charge la fièvre, entraîne-toi et bats des records !",
        soloTitle: "Record (Solo)", soloDesc: "10 niveaux et final x2",
        bombTitle: "Ballon Bombe", bombDesc: "Chaque jonglage ajoute du temps à la bombe !",
        practiceTitle: "Entraînement", practiceDesc: "Sans chronomètre",
        pvpTitle: "1v1 + Boss", pvpDesc: "Affronte les boss",
        tourneyTitle: "Tournoi", tourneyDesc: "Quart, demi et finale",
        menu: "Menu", tap: "Swipe = Puissance • Doux = Lob • Au-dessus = Piqué",
        installBtn: "Installer", updateBtn: "Mise à jour", navAchieve: "Objectifs & Pass", navLeaderboard: "Classement", navShop: "Boutique",
        lbTitle: "Classement mondial", lbBest: "Votre record :", lbSave: "Enregistrer",
        lbNamePlaceholder: "Entrez votre pseudo...", lbRankPrefix: "Votre rang :",
        lbConnectError: "Classement indisponible — records locaux",
        shopTitle: "Boutique & Entraînement", tabUpgrades: "Entraînement", tabClubs: "Clubs", tabSkins: "Ballons", tabPaddles: "Raquettes", tabFx: "Effets", tabStadiums: "Stades", tabSongs: "Musique",
        achieveTitle: "Objectifs & Season Pass", achievementsSectionTitle: "Succès & Secrets",
        gameOver: "Partie terminée !", timeUp: "Temps écoulé !", bombExploded: "💣 Bombe explosée !",
        duelWon: "Boss battu !", duelLost: "Le boss a gagné !", tourneyWon: "Champion !",
        tourneyStages: ["Quart", "Demi-finale", "Finale"],
        scoreTxt: "Score", bestTxt: "Record", myBestLbl: "Mon record : ", top1Lbl: "Top #1 : ",
        liveBestPrefix: "Record : ", newRecordLive: "👑 NOUVEAU RECORD !",
        nearMissMsg: "Si proche ! Plus que {diff} pts !",
        retry: "Rejouer", shareBtn: "Carte de score", sharedCopied: "Copié",
        buy: "Améliorer / Acheter", equip: "Équiper", equipped: "Équipé", maxed: "MAX ★", claim: "Réclamer", claimed: "Réclamé ✓", inProgress: "En cours",
        notEnoughCoins: "Pas assez de pièces",
        diffEasy: "Facile", diffMedium: "Moyen", diffHard: "Difficile",
        levelPrefix: "Niveau", practiceBadge: "🏋️ Entraînement", bombBadge: "💣 Bombe", chargeLbl: "Jauge FEVER",
        overdriveLbl: "🔥 OVERDRIVE", hotMinuteLbl: "🔥 FEVER",
        weatherRain: "🌧️ Pluie", weatherWind: "🌬️ Vent latéral",
        mJuggles: "Fais {n} jonglages", mTargets: "Touche {n} cibles", mCombo: "Combo x{n}",
        duelMission: "Boss {botName} [{tag}] • {p}-{b} (But {goal}) • Jonglages {j}",
        botStyles: { technical: "Magicien", aggressive: "Blitz", guardian: "Gardien" },
        cyclePill: "🔄 Cycle #{c} • Dans {d}j",
        cycleBoxTitle: "Rotation Cycle #{c} (Tous les {days}j)",
        cycleNextIn: "Changement dans {d}j ({h}h)",
        seasonPassTitle: "🎟️ Season Pass (XP: {xp})",
        dailyTitle: "Défi du jour", weeklyTitle: "Quête hebdo (150)", seriesTitle: "Série de quêtes (Niv. {t})", streakLbl: "Série", dailyProgLbl: "Jour",
        runJugglesLbl: "Jonglages", runComboLbl: "Combo max",
        statJuggles: "Jonglages", statDuels: "Victoires", statTrophies: "Trophées", statCombo: "Combo max",
        recent
let audioCtx = null;
let audioLevel = 1.0;
let bgmInterval = null;
let lastSoundAt = 0;

function initAudio() {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended') audioCtx.resume();
}

function updateAudioIcon() {
    const icon = document.getElementById('audio-icon');
    if (icon) icon.innerText = audioLevel <= 0.01 ? '🔇' : audioLevel < 0.7 ? '🔉' : '🔊';
}

function playSound(type) {
    if (audioLevel <= 0.01) return;
    const nowMs = performance.now();
    if (nowMs - lastSoundAt < 45) return;
    lastSoundAt = nowMs;
    try {
        initAudio();
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        const now = audioCtx.currentTime;
        const pitchLift = 1 + Math.min(0.22, combo * 0.025) + (isHotMinuteActive() ? 0.08 : 0);
        const profiles = {
            kick: ['triangle', 210, 55, 0.12, 0.55],
            spin: ['sine', 350, 780, 0.14, 0.45],
            firekick: ['sawtooth', 320, 90, 0.18, 0.6],
            target: ['sine', 520, 980, 0.18, 0.5],
            powerup: ['sine', 400, 800, 0.2, 0.45],
            levelup: ['triangle', 440, 880, 0.28, 0.55],
            hazard: ['sawtooth', 190, 75, 0.24, 0.5],
            fail: ['sawtooth', 150, 80, 0.3, 0.35]
        };
        const [wave, fStart, fEnd, dur, vol] = profiles[type] || profiles.kick;
        osc.type = wave;
        osc.frequency.setValueAtTime(fStart * pitchLift, now);
        osc.frequency.exponentialRampToValueAtTime(Math.max(40, fEnd * pitchLift), now + dur);
        gain.gain.setValueAtTime(vol * audioLevel, now);
        gain.gain.linearRampToValueAtTime(0.01, now + dur);
        osc.start(now);
        osc.stop(now + dur);
    } catch {}
}

function cycleAudioLevel() {
    audioLevel = audioLevel > 0.7 ? 0.45 : audioLevel > 0.1 ? 0.0 : 1.0;
    updateAudioIcon();
    if (audioLevel <= 0.01 && bgmInterval) {
        clearInterval(bgmInterval);
        bgmInterval = null;
    } else if (audioLevel > 0.01 && activeSong !== 'none' && gameRunning && !isPaused) {
        startBGM();
    }
}

function startBGM() {
    if (bgmInterval) clearInterval(bgmInterval);
    const song = songsData.find(s => s.id === activeSong) || songsData[0];
    if (song.id === 'none' || !song.notes.length || audioLevel <= 0.01) return;
    initAudio();
    let step = 0;
    const dur = Math.max(0.11, (song.tempo / 1000) * 0.72);
    const peakGain = (song.wave === 'sawtooth' || song.wave === 'square' ? 0.032 : 0.055) * audioLevel;
    bgmInterval = setInterval(() => {
        if (audioLevel <= 0.01 || activeSong === 'none' || isPaused || !gameRunning) return;
        try {
            const now = audioCtx.currentTime;
            const osc = audioCtx.createOscillator();
            const gain = audioCtx.createGain();
            osc.type = song.wave;
            const paceMult = isHotMinuteActive() ? 1.12 : isOverdriveActive() ? 1.06 : 1.0;
            osc.frequency.setValueAtTime(song.notes[step % song.notes.length] * paceMult, now);
            gain.gain.setValueAtTime(peakGain, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
            osc.connect(gain);
            gain.connect(audioCtx.destination);
            osc.start(now);
            osc.stop(now + dur);
            step++;
        } catch {}
    }, song.tempo);
}

const canvas = document.getElementById('gameCanvas');
const ctx = canvas ? canvas.getContext('2d') : null;

let gameMode = 'solo';
let gameRunning = false;
let isPaused = false;
let cleanHudActive = false;
let score = 0;
let runJuggles = 0;
let runBestCombo = 0;
let soloTimeRemaining = 65;
let lastFrameTime = 0;
let endReason = 'fall';
let currentLevel = 1;
let stageTaskHits = 0;
let stageTaskTarget = 2;
let stageTaskRewarded = false;
let weatherMode = 'clear';
let rainDrops = [];
let levelUpBanner = null;
let particles = [];
let shockwaves = [];
let ballTrail = [];
let floatingTexts = [];
let animFrameId = null;
let screenShake = 0;
let hitstopFrames = 0;
let passedRecordLive = false;
let opponentScore = 0;
let duelGoal = 5;
let targetRaceMode = false;
let tournamentRound = 0;
let tournamentWins = 0;
let currentBotStyle = 'technical';
let comebackAwarded = false;
let combo = 0;
let isFireMode = false;
let chargeMeter = 0;
let overdriveEnd = 0;
let currentMission = { kind: 'juggles', target: 14, progress: 0 };
let bonusTargets = [];
let targetCooldown = 0;
let chainStep = 1;
let goldenTarget = null;
let hazardCard = null;
let hazardTimer = 0;
let movingObstacle = null;
let extraSoloBall = null;
let bonusGate = null;
let gateCooldown = 520;
let hotMinuteEnd = 0;
let powerups = [];
let powerupTimer = 0;
let widePaddleEnd = 0;
let slowMoEnd = 0;
let ballSurgeEnd = 0;
let activePointerId = null;
let dragOffsetX = 0;
let lastHitMarker = null;
let nearMissCooldown = 0;

let ball = { x: 0, y: 0, prevY: 0, vx: 0, vy: 0, radius: 20, rot: 0, spinRate: 0, hitFlash: 0, powerShot: false };
let player = { x: 0, y: 0, prevX: 0, vx: 0, baseWidth: 92, width: 92, height: 26, recoil: 0 };
let bot = { x: 0, y: 0, baseY: 35, width: 90, height: 26, specialUntil: 0, specialCooldown: 220 };

const isSoloMode = () => gameMode === 'solo';
const isBombMode = () => gameMode === 'bomb';
const isPracticeMode = () => gameMode === 'practice';
const isDuelMode = () => gameMode === 'pvp' || gameMode === 'tournament';
const isOverdriveActive = () => Date.now() < overdriveEnd;
const isHotMinuteActive = () => (isSoloMode() || isBombMode()) && ((Date.now() < hotMinuteEnd) || (soloTimeRemaining > 0 && soloTimeRemaining <= 6));

function toggleCleanHud() {
    cleanHudActive = !cleanHudActive;
    const hud = document.getElementById('hud-panel');
    const tip = document.getElementById('tap-instruction');
    if (hud) hud.classList.toggle('hidden', cleanHudActive);
    if (tip) tip.classList.toggle('hidden', cleanHudActive);
}

function clearAllArenaEntities() {
    powerups = [];
    particles = [];
    shockwaves = [];
    ballTrail = [];
    floatingTexts = [];
    bonusTargets = [];
    rainDrops = [];
    bonusGate = null;
    goldenTarget = null;
    hazardCard = null;
    movingObstacle = null;
    extraSoloBall = null;
    lastHitMarker = null;
    levelUpBanner = null;
    weatherMode = 'clear';
    ballSurgeEnd = 0;
}

function updateWeatherBadge() {
    const el = document.getElementById('weather-badge');
    if (!el) return;
    const league = getActiveLeagueObj();
    if (weatherMode === 'rain' || league.rain) {
        el.innerText = translations[lang].weatherRain;
        el.classList.remove('hidden');
    } else if (weatherMode === 'wind' || league.windForce > 0 || league.id !== 'street') {
        el.innerText = `${league.icon} ${league.name[lang] || league.name.en}`;
        el.classList.remove('hidden');
    } else {
        el.classList.add('hidden');
    }
}

function updateWeatherState() {
    const league = getActiveLeagueObj();
    let nextWeather = 'clear';
    if (isSoloMode() && currentLevel >= 5) nextWeather = currentLevel % 2 === 0 ? 'wind' : 'rain';
    else if (gameMode === 'tournament' && tournamentRound >= 1) nextWeather = tournamentRound === 1 ? 'rain' : 'wind';
    else if (league.rain) nextWeather = 'rain';
    else if (league.windForce > 0) nextWeather = 'wind';

    if (nextWeather !== weatherMode || (nextWeather === 'rain' && rainDrops.length === 0)) {
        weatherMode = nextWeather;
        if (weatherMode === 'rain') {
            rainDrops = Array.from({ length: 24 }, () => ({
                x: Math.random() * Math.max(200, canvas.width),
                y: Math.random() * Math.max(240, canvas.height),
                len: 10 + Math.random() * 8,
                spd: 7 + Math.random() * 4
            }));
        } else {
            rainDrops = [];
        }
    }
    updateWeatherBadge();
}

function spawnHitEffect(x, y, baseColor) {
    const fxObj = fxData.find(f => f.id === activeFx) || fxData[0];
    const pCount = (isFireMode || ball.powerShot || Math.abs(player.vx) >= 7.5) ? 16 : 10;
    const color = activeFx === 'sparks_fx' ? baseColor : fxObj.color;
    pushParticles(Array.from({ length: pCount }, (_, i) => ({
        x, y,
        vx: (Math.random() - 0.5) * (activeFx === 'confetti_fx' ? 14 : 11),
        vy: (Math.random() - 0.5) * (activeFx === 'confetti_fx' ? 14 : 11) - (activeFx === 'stars_fx' ? 1.5 : 0),
        life: 1.0,
        color: activeFx === 'confetti_fx' ? ['#f43f5e', '#38bdf8', '#facc15', '#34d399'][i % 4] : color
    })));
    if (activeFx === 'shockwave_fx' || ball.powerShot) {
        shockwaves.push({ x, y, r: 8, maxR: 48, alpha: 0.75, color: activeFx === 'shockwave_fx' ? '#38bdf8' : '#fb7185' });
    }
}

function pushParticles(list) {
    for (const p of list) {
        if (particles.length >= MAX_PARTICLES) particles.shift();
        particles.push(p);
    }
}

function releaseAllPointers() {
    if (activePointerId !== null && canvas) {
        try { canvas.releasePointerCapture(activePointerId); } catch {}
    }
    activePointerId = null;
    dragOffsetX = 0;
}

function updateLiveScoreBoard() {
    const bigEl = document.getElementById('live-center-score');
    if (!bigEl) return;
    if (isDuelMode()) {
        bigEl.className = 'px-5 py-1.5 rounded-3xl bg-slate-950/65 backdrop-blur-sm border border-indigo-400/40 text-3xl font-black tracking-tight text-indigo-300';
        bigEl.innerText = `${score} : ${opponentScore}`;
    } else {
        bigEl.className = 'px-6 py-1.5 rounded-3xl bg-slate-950/65 backdrop-blur-sm border border-emerald-400/35 text-5xl font-black tracking-tight text-emerald-400';
        bigEl.innerText = String(score);
    }
}

function updateStageModifierUI() {
    const pill = document.getElementById('stage-modifier-pill');
    if (!pill) return;
    if (!isSoloMode()) {
        pill.classList.add('hidden');
        return;
    }
    const st = getCurrentStageDef();
    pill.innerText = st.pill[lang] || st.pill.en;
    pill.classList.remove('hidden');
}

function updateStageTrackUI() {
    const row = document.getElementById('stage-track-row');
    if (!row) return;
    if (!isSoloMode()) {
        row.classList.add('hidden');
        return;
    }
    row.classList.remove('hidden');
    const t = translations[lang];
    const prevMin = STAGE_DEFS.find(s => s.lvl === currentLevel)?.minScore ?? (220 + (currentLevel - 11) * 45);
    const nextInfo = getNextStageThreshold(currentLevel);
    const spanPts = Math.max(1, nextInfo.targetScore - prevMin);
    const pct = Math.max(0, Math.min(100, Math.round(((score - prevMin) / spanPts) * 100)));

    document.getElementById('stage-track-label').innerText = t.stageNextLbl
        .replace('{lvl}', String(nextInfo.nextLvl))
        .replace('{pts}', String(nextInfo.targetScore));
    document.getElementById('stage-track-fill').style.width = `${pct}%`;
    document.getElementById('stage-task-pill').innerText = stageTaskRewarded
        ? '✓ +3 🪙'
        : t.stageTaskLbl.replace('{cur}', String(Math.min(stageTaskTarget, stageTaskHits))).replace('{target}', String(stageTaskTarget));
}

function updateTimerBadge() {
    const timerEl = document.getElementById('timer-badge');
    const hotEl = document.getElementById('hot-minute-badge');
    const clutchActive = isSoloMode() && soloTimeRemaining > 0 && soloTimeRemaining <= 10;
    if (hotEl) {
        if (isHotMinuteActive()) {
            const secLeft = Date.now() < hotMinuteEnd
                ? Math.max(1, Math.ceil((hotMinuteEnd - Date.now()) / 1000))
                : Math.max(1, Math.ceil(soloTimeRemaining));
            hotEl.innerText = `${translations[lang].hotMinuteLbl} ${secLeft}s`;
            hotEl.classList.remove('hidden');
        } else {
            hotEl.classList.add('hidden');
        }
    }
    if (!timerEl) return;
    if (isBombMode()) {
        timerEl.classList.remove('hidden');
        const sec = Math.max(0, soloTimeRemaining).toFixed(1);
        timerEl.innerText = `💣 ${sec}s`;
        timerEl.className = soloTimeRemaining <= 3.0
            ? 'text-xs font-black text-rose-200 bg-rose-900/90 px-2.5 py-1 rounded-xl border border-rose-400 animate-ping'
            : 'text-xs font-black text-orange-300 bg-orange-950/80 px-2.5 py-1 rounded-xl border border-orange-500/40';
        return;
    }
    if (!isSoloMode()) {
        timerEl.classList.toggle('hidden', !isPracticeMode());
        if (isPracticeMode()) {
            timerEl.className = 'text-xs font-bold text-teal-300 bg-teal-950/80 px-2.5 py-1 rounded-xl border border-teal-500/30';
            timerEl.innerText = translations[lang].practiceBadge;
        }
        return;
    }
    timerEl.classList.remove('hidden');
    const sec = Math.max(0, Math.ceil(soloTimeRemaining));
    timerEl.innerText = `⏱️ ${sec}s`;
    timerEl.className = clutchActive
        ? 'text-xs font-black text-rose-200 bg-rose-900/90 px-2.5 py-1 rounded-xl border border-rose-400 animate-pulse'
        : 'text-xs font-black text-amber-300 bg-amber-950/80 px-2.5 py-1 rounded-xl border border-amber-500/30';
}

function togglePauseGame() {
    if (!gameRunning) return;
    isPaused = !isPaused;
    releaseAllPointers();
    document.getElementById('pause-overlay').classList.toggle('hidden', !isPaused);
    const icon = document.getElementById('pause-icon');
    if (icon) icon.innerText = isPaused ? '▶' : '⏸';
    if (!isPaused) {
        lastFrameTime = performance.now();
        if (!animFrameId) animFrameId = requestAnimationFrame(gameLoop);
    } else if (animFrameId) {
        cancelAnimationFrame(animFrameId);
        animFrameId = null;
    }
}

function getDifficultyConfig() {
    const cycId = getCycleInfo().theme.id;
    const duelBoost = cycId === 'duel_clash' ? 1.07 : 1.0;
    if (difficulty === 'easy') return { speedScale: 0.85, gravityScale: 0.84, kickPower: 18.8, botTrack: 0.095 * duelBoost, botSpeedCap: 4.4 * duelBoost, widthBonus: 12 };
    if (difficulty === 'hard') return { speedScale: 1.18, gravityScale: 1.15, kickPower: 21.4, botTrack: 0.22 * duelBoost, botSpeedCap: 8.5 * duelBoost, widthBonus: -8 };
    return { speedScale: 0.98, gravityScale: 0.95, kickPower: 19.8, botTrack: 0.15 * duelBoost, botSpeedCap: 6.2 * duelBoost, widthBonus: 0 };
}

const getBasePlayerWidth = () => Math.max(68, 90 + getDifficultyConfig().widthBonus + (upgrades.paddleWidth || 0) * 7);
const getEscalationFactor = () => (isPracticeMode() || isBombMode()) ? 1.0 : Math.min(1.38, 1 + (currentLevel - 1) * 0.042);

function updateLevelBadge() {
    const t = translations[lang];
    const el = document.getElementById('level-badge');
    if (!el) return;
    if (gameMode === 'tournament') el.innerText = `🏆 ${t.tourneyStages[Math.min(tournamentRound, 2)]} (${score}:${opponentScore})`;
    else if (gameMode === 'pvp') el.innerText = targetRaceMode ? `🎯 ${score} : ${opponentScore}` : `👾 ${score} : ${opponentScore}`;
    else if (isBombMode()) el.innerText = t.bombBadge;
    else if (isPracticeMode()) el.innerText = t.practiceBadge;
    else el.innerText = `${t.levelPrefix} ${currentLevel}`;
}

function applyStageSetupOnLevelUp(newLvl) {
    if (!isSoloMode()) return;
    stageTaskHits = 0;
    stageTaskTarget = newLvl % 2 === 0 ? 2 : 3;
    stageTaskRewarded = false;
    updateWeatherState();
    const st = getCurrentStageDef();
    if (st.mod === 'chain_gold' || st.mod === 'champions_finale') spawnGoldenTarget();
    if (st.mod === 'double_targets' || st.mod === 'sprint_targets' || st.mod === 'champions_finale') ensureTargetCount(2);
    if (st.mod === 'moving_barrier' || st.mod === 'storm_barrier' || st.mod === 'champions_finale') ensureMovingObstacle(true);
    if (st.mod === 'turbo_gate' || st.mod === 'champions_finale') spawnBonusGate();
    if (st.mod === 'dual_balls' || st.mod === 'champions_finale') ensureExtraSoloBall(true);
    updateStageTrackUI();
}

function triggerLevelUpCelebration(newLvl) {
    const t = translations[lang];
    const st = getCurrentStageDef();
    const phrase = t.levelUpPhrases[(newLvl - 2) % t.levelUpPhrases.length].replace('{lvl}', String(newLvl));
    const sub = gameMode === 'tournament'
        ? t.tourneyStages[Math.min(tournamentRound, 2)]
        : (st.title[lang] || st.title.en);
    triggerGoalOrRecordCelebration(phrase, sub, '#34d399');
    playSound('levelup');
    updateStageModifierUI();
    if (isSoloMode()) {
        soloTimeRemaining = Math.min(90, soloTimeRemaining + 7);
        updateTimerBadge();
        applyStageSetupOnLevelUp(newLvl);
    }
}

function handleScoreChanged() {
    updateLiveScoreBoard();
    if (isSoloMode()) {
        updateStageTrackUI();
        updateDailyProgress('score', score, true);
        if (!passedRecordLive && personalBest > 0 && score > personalBest) {
            passedRecordLive = true;
            playSound('levelup');
            triggerGoalOrRecordCelebration(translations[lang].newRecordLive, `${tSafeScore()} ${score}`, '#fde047');
        }
        updateLiveBestTargetUI();
        const nextLvl = computeLevelFromScore(score);
        if (nextLvl > currentLevel) {
            currentLevel = nextLvl;
            updateLevelBadge();
            triggerLevelUpCelebration(currentLevel);
        }
    } else {
        updateLevelBadge();
        updateChargeAndMissionUI();
    }
    if (isPracticeMode()) {
        if (score >= 25) ensureMovingObstacle(true);
        if (score >= 50) ensureExtraSoloBall(true);
    }
    achievements.juggles_50.progress = Math.max(achievements.juggles_50.progress, careerStats.totalJuggles);
    if (isSoloMode()) achievements.score_100.progress = Math.max(achievements.score_100.progress, score);
    saveGameData();
}

function tSafeScore() {
    return translations[lang]?.scoreTxt || 'Score';
}

function pickNextMission() {
    if (!isSoloMode()) {
        updateChargeAndMissionUI();
        return;
    }
    const cycShift = getCycleInfo().cycleNumber;
    const s = Math.min(1.5, 1 + (currentLevel - 1) * 0.08);
    const pool = [
        { kind: 'juggles', target: Math.round((12 + Math.floor(Math.random() * 6)) * s), progress: 0 },
        { kind: 'targets', target: Math.max(3, Math.round((3 + Math.floor(Math.random() * 2)) * Math.min(1.3, s))), progress: 0 },
        { kind: 'combo', target: Math.min(7, 4 + Math.floor(Math.random() * 2) + Math.floor((currentLevel - 1) / 3)), progress: Math.min(4, combo) }
    ];
    currentMission = pool[(cycShift + Math.floor(Math.random() * pool.length)) % pool.length];
    if (currentMission.kind === 'combo') currentMission.progress = Math.min(currentMission.target, combo);
    updateChargeAndMissionUI();
}

function addCharge(amount) {
    if (isOverdriveActive()) return;
    const sweepMult = getCycleInfo().theme.id === 'sweep_turbo' ? 1.2 : 1.0;
    chargeMeter = Math.min(100, chargeMeter + amount * sweepMult);
    if (chargeMeter >= 100) {
        chargeMeter = 0;
        overdriveEnd = Date.now() + 7500;
        playSound('powerup');
        addFloatingText('🔥 FEVER OVERDRIVE x2!', canvas.width / 2, canvas.height * 0.32, '#f97316');
    }
    updateChargeAndMissionUI();
}

function advanceMission(kind, amountOrSet = 1, isAbsolute = false) {
    if (!isSoloMode() || !currentMission || currentMission.kind !== kind) return;
    currentMission.progress = isAbsolute ? Math.max(currentMission.progress, amountOrSet) : currentMission.progress + amountOrSet;
    if (currentMission.progress >= currentMission.target) {
        const bonusCoins = Math.round(5 * getCycleInfo().theme.coinMult);
        score += 4;
        coins += bonusCoins;
        soloTimeRemaining = Math.min(90, soloTimeRemaining + 5);
        hotMinuteEnd = Date.now() + 8000;
        widePaddleEnd = Math.max(widePaddleEnd, Date.now() + 8000);
        updateTimerBadge();
        saveGameData();
        handleScoreChanged();
        addFloatingText(`🔥 FEVER x2! +4 | +${bonusCoins} 🪙 | +5s`, canvas.width / 2, canvas.height * 0.25, '#fde047');
        pickNextMission();
    } else {
        updateChargeAndMissionUI();
    }
}

function updateChargeAndMissionUI() {
    const t = translations[lang];
    const barEl = document.getElementById('charge-bar-fill');
    const pctEl = document.getElementById('charge-pct');
    const lblEl = document.getElementById('charge-label');
    const mTextEl = document.getElementById('mission-text');
    const mProgEl = document.getElementById('mission-progress');
    if (!barEl || !pctEl || !lblEl || !mTextEl || !mProgEl) return;

    if (isOverdriveActive()) {
        lblEl.innerText = `${t.overdriveLbl} (${Math.max(1, Math.ceil((overdriveEnd - Date.now()) / 1000))}s)`;
        barEl.style.width = '100%';
        pctEl.innerText = 'x2';
    } else {
        lblEl.innerText = t.chargeLbl;
        barEl.style.width = `${chargeMeter}%`;
        pctEl.innerText = `${Math.floor(chargeMeter)}%`;
    }

    if (isDuelMode()) {
        const prof = BOT_PROFILES[currentBotStyle] || BOT_PROFILES.technical;
        const tagTxt = prof.tag[lang] || prof.tag.en;
        mTextEl.innerText = t.duelMission
            .replace('{botName}', prof.name)
            .replace('{tag}', tagTxt)
            .replace('{p}', score)
            .replace('{b}', opponentScore)
            .replace('{goal}', duelGoal)
            .replace('{j}', runJuggles);
        mProgEl.innerText = `⚽ ${runJuggles}`;
        return;
    }
    if (isBombMode()) {
        mTextEl.innerText = `${t.bombBadge} • ${t.runComboLbl}: ${runBestCombo}`;
        mProgEl.innerText = `⚽ ${runJuggles}`;
        return;
    }
    if (isPracticeMode()) {
        mTextEl.innerText = `${t.practiceBadge} • ${t.runComboLbl}: ${runBestCombo}`;
        mProgEl.innerText = `⚽ ${runJuggles}`;
        return;
    }
    const tpl = currentMission.kind === 'juggles' ? t.mJuggles : currentMission.kind === 'targets' ? t.mTargets : t.mCombo;
    mTextEl.innerText = tpl.replace('{n}', currentMission.target);
    mProgEl.innerText = `${Math.min(currentMission.progress, currentMission.target)}/${currentMission.target}`;
}

function spawnSingleBonusTarget(forcedChainStep = null) {
    if (!isSoloMode() && !isPracticeMode() && !isBombMode()) return;
    const cfg = getDifficultyConfig();
    const stMod = isSoloMode() ? getCurrentStageDef().mod : 'warmup';
    const focusChance = 0.45 + (upgrades.controlFocus || 0) * 0.08 + (getCycleInfo().theme.id === 'targets_rush' ? 0.15 : 0);
    const isFastSprint = stMod === 'sprint_targets' || stMod === 'champions_finale' || Math.random() < focusChance;
    const stepNum = forcedChainStep || chainStep;
    bonusTargets.push({
        x: Math.random() * Math.max(40, canvas.width - 96) + 48,
        y: Math.random() * Math.max(40, canvas.height * 0.48 - 95) + 95,
        radius: isFastSprint ? 20 : 23,
        vx: (Math.random() > 0.5 ? 1 : -1) * (isFastSprint ? 2.75 : 1.45 + Math.min(2.1, currentLevel * 0.14)) * cfg.speedScale,
        pulse: Math.random() * Math.PI * 2,
        fast: isFastSprint,
        chain: stepNum
    });
}

function ensureTargetCount(n = 1) {
    if (!isSoloMode() && !isPracticeMode() && !isBombMode()) {
        bonusTargets = [];
        return;
    }
    while (bonusTargets.length < n) spawnSingleBonusTarget();
}

function spawnBonusGate() {
    if (!isSoloMode() || bonusGate) return;
    const fastGate = getCurrentStageDef().mod === 'turbo_gate';
    bonusGate = {
        x: canvas.width / 2 - 42,
        y: canvas.height * 0.30,
        width: 84,
        height: 22,
        vx: (Math.random() > 0.5 ? 1 : -1) * (fastGate ? 2.4 : 1.65) * getDifficultyConfig().speedScale,
        life: 520
    };
}

function spawnGoldenTarget() {
    if (!isSoloMode() || goldenTarget) return;
    goldenTarget = {
        x: Math.random() * Math.max(60, canvas.width - 100) + 50,
        y: canvas.height * 0.24 + Math.random() * (canvas.height * 0.20),
        radius: 20,
        vx: (Math.random() > 0.5 ? 1 : -1) * 2.1 * getDifficultyConfig().speedScale,
        pulse: 0
    };
}

function spawnHazardCard() {
    if (!isSoloMode() || hazardCard) return;
    hazardCard = {
        x: Math.random() * Math.max(60, canvas.width - 100) + 50,
        y: canvas.height * 0.35 + Math.random() * (canvas.height * 0.16),
        radius: 19,
        life: 360
    };
}

function ensureMovingObstacle(force = false) {
    if (!isSoloMode() && !isPracticeMode()) {
        movingObstacle = null;
        return;
    }
    const stMod = isSoloMode() ? getCurrentStageDef().mod : 'warmup';
    const allowed = force || stMod === 'moving_barrier' || stMod === 'storm_barrier' || stMod === 'champions_finale';
    if (allowed && !movingObstacle) {
        movingObstacle = {
            x: canvas.width / 2 - 40,
            y: canvas.height * 0.44,
            width: 80,
            height: 14,
            vx: (1.8 + Math.min(2.2, currentLevel * 0.16)) * getDifficultyConfig().speedScale
        };
    }
}

function ensureExtraSoloBall(force = false) {
    if (!isSoloMode() && !isPracticeMode()) {
        extraSoloBall = null;
        return;
    }
    const stMod = isSoloMode() ? getCurrentStageDef().mod : 'warmup';
    const allowed = force || stMod === 'dual_balls' || stMod === 'champions_finale';
    if (allowed && !extraSoloBall) {
        const s = getDifficultyConfig().speedScale;
        extraSoloBall = { x: canvas.width * 0.35, y: canvas.height * 0.32, vx: 2.2 * s, vy: -7.8 * s, radius: 16, rot: 0, spinRate: 0.08 };
        addFloatingText('⚽⚽ כדור בונוס!', canvas.width / 2, canvas.height * 0.35, '#38bdf8');
    }
}

function resizeCanvas() {
    if (!canvas) return;
    const rect = canvas.parentElement.getBoundingClientRect();
    canvas.width = Math.max(300, Math.floor(rect.width));
    canvas.height = Math.max(340, Math.floor(rect.height));
}

window.addEventListener('resize', () => {
    if (gameRunning) {
        resizeCanvas();
        player.x = Math.max(0, Math.min(canvas.width - player.width, player.x));
        player.y = canvas.height - 65;
    }
});

function setupMatchForMode(mode, keepTournamentProgress = false) {
    syncDailyAndStreak();
    clearAllArenaEntities();
    gameMode = mode;
    isPaused = false;
    releaseAllPointers();
    document.getElementById('pause-overlay').classList.add('hidden');
    document.getElementById('game-over-overlay').classList.add('hidden');
    const pIcon = document.getElementById('pause-icon');
    if (pIcon) pIcon.innerText = '⏸';

    resizeCanvas();
    player.baseWidth = getBasePlayerWidth();
    player.width = player.baseWidth;
    player.recoil = 0;
    player.vx = 0;
    bot.width = difficulty === 'hard' ? 96 : difficulty === 'easy' ? 78 : 88;
    bot.baseY = 35;
    bot.y = 35;
    bot.specialUntil = 0;
    bot.specialCooldown = 220;
    resetPositions();
    player.prevX = player.x;

    sponsorProgress = 0;
    sponsorBroken = false;
    sponsorClaimedInRun = false;
    secretStats.wallBouncesInRun = 0;

    if (!keepTournamentProgress) {
        tournamentRound = 0;
        tournamentWins = 0;
        score = 0;
    }
    const styleOrder = ['technical', 'aggressive', 'guardian'];
    currentBotStyle = mode === 'tournament' ? styleOrder[Math.min(tournamentRound, 2)] : styleOrder[Math.floor(Math.random() * 3)];
    targetRaceMode = mode === 'pvp' && Math.random() < 0.45;

    runJuggles = 0;
    runBestCombo = 0;
    soloTimeRemaining = isBombMode() ? 9.0 : 65;
    endReason = 'fall';
    passedRecordLive = false;
    comebackAwarded = false;
    stageTaskHits = 0;
    stageTaskTarget = 2;
    stageTaskRewarded = false;
    nearMissCooldown = 0;
    opponentScore = 0;
    duelGoal = mode === 'tournament' ? 3 + tournamentRound : 5;
    currentLevel = 1;
    combo = 0;
    isFireMode = false;
    ball.powerShot = false;
    ball.spinRate = 0;
    ball.hitFlash = 0;
    chargeMeter = 0;
    overdriveEnd = 0;
    hotMinuteEnd = 0;
    chainStep = 1;
    gateCooldown = 520;
    screenShake = 0;
    hitstopFrames = 0;
    widePaddleEnd = 0;
    slowMoEnd = 0;
    ballSurgeEnd = 0;
    powerupTimer = 0;
    targetCooldown = 0;
    hazardTimer = 0;

    if (isSoloMode() || isPracticeMode() || isBombMode()) {
        ensureTargetCount(1);
    } else {
        const t = translations[lang];
        const prof = BOT_PROFILES[currentBotStyle] || BOT_PROFILES.technical;
        const stageBanner = mode === 'tournament' ? t.tourneyStages[Math.min(tournamentRound, 2)] : (targetRaceMode ? `${t.pvpTitle} • 🎯` : t.pvpTitle);
        levelUpBanner = {
            phrase: `👾 ${stageBanner}`,
            sub: `${prof.name} • ${prof.tag[lang] || prof.tag.en}`,
            alpha: 1.0,
            scale: 0.9,
            createdAt: Date.now(),
            duration: 1700
        };
    }

    updateWeatherState();
    pickNextMission();
    updateStageModifierUI();
    updateStageTrackUI();
    updateTimerBadge();
    document.getElementById('combo-badge').classList.add('hidden');
    updateLiveScoreBoard();
    updateLiveBestTargetUI();
    updateLevelBadge();
    updateSponsorHudUI();
    saveGameData();
    startBGM();
    lastFrameTime = performance.now();
}

function startGame(mode, keepTournamentProgress = false) {
    if (!ctx) return;
    if (animFrameId) {
        cancelAnimationFrame(animFrameId);
        animFrameId = null;
    }
    releaseAllPointers();
    document.getElementById('main-menu').classList.add('hidden');
    document.getElementById('main-menu').classList.remove('flex');
    document.getElementById('game-container').classList.remove('hidden');
    setupMatchForMode(mode, keepTournamentProgress);
    gameRunning = true;
    animFrameId = requestAnimationFrame(gameLoop);
}

function returnToMenu() {
    gameRunning = false;
    isPaused = false;
    combo = 0;
    isFireMode = false;
    overdriveEnd = 0;
    hotMinuteEnd = 0;
    releaseAllPointers();
    if (animFrameId) {
        cancelAnimationFrame(animFrameId);
        animFrameId = null;
    }
    if (bgmInterval) {
        clearInterval(bgmInterval);
        bgmInterval = null;
    }
    clearAllArenaEntities();
    updateWeatherState();
    document.getElementById('combo-badge').classList.add('hidden');
    document.getElementById('pause-overlay').classList.add('hidden');
    document.getElementById('game-over-overlay').classList.add('hidden');
    document.getElementById('game-container').classList.add('hidden');
    const menu = document.getElementById('main-menu');
    menu.classList.remove('hidden');
    menu.classList.add('flex');
    updateUIStrings();
}

function resetPositions(serveTowardPlayer = false) {
    const s = getDifficultyConfig().speedScale;
    ball.x = canvas.width / 2;
    ball.y = canvas.height * 0.44;
    ball.prevY = ball.y;
    ball.vx = (Math.random() - 0.5) * 3.4 * s;
    ball.vy = (serveTowardPlayer ? 5.0 : -5.6) * s;
    ball.rot = 0;
    ball.spinRate = 0;
    ball.hitFlash = 0;
    ball.powerShot = false;
    ballTrail = [];
    player.x = canvas.width / 2 - player.width / 2;
    player.y = canvas.height - 65;
    if (isDuelMode()) {
        bot.x = canvas.width / 2 - bot.width / 2;
        bot.y = bot.baseY;
    }
}

function handlePaddlePointer(e, isStart) {
    if (!gameRunning || isPaused || !canvas) return;
    if (activePointerId !== null && !isStart && e.pointerId !== activePointerId) return;
    if (e.cancelable) e.preventDefault();
    const touchX = e.clientX - canvas.getBoundingClientRect().left;
    if (isStart) {
        activePointerId = e.pointerId;
        try { canvas.setPointerCapture(e.pointerId); } catch {}
        const center = player.x + player.width / 2;
        dragOffsetX = Math.abs(touchX - center) <= player.width * 0.75 ? touchX - center : 0;
    }
    player.x = Math.max(0, Math.min(canvas.width - player.width, touchX - dragOffsetX - player.width / 2));
}

if (canvas) {
    canvas.addEventListener('pointerdown', e => handlePaddlePointer(e, true), { passive: false });
    canvas.addEventListener('pointermove', e => handlePaddlePointer(e, false), { passive: false });
    const releasePointer = e => { if (activePointerId !== null && e.pointerId === activePointerId) releaseAllPointers(); };
    canvas.addEventListener('pointerup', releasePointer);
    canvas.addEventListener('pointercancel', releasePointer);
}

const addFloatingText = (text, x, y, color) => floatingTexts.push({ text, x, y, life: 1.0, color });

function spawnPowerup() {
    const types = [
        { type: 'wide', color: '#10b981', icon: '↔️' },
        { type: 'coin', color: '#fbbf24', icon: '🪙' },
        { type: 'slow', color: '#38bdf8', icon: '❄️' },
        { type: 'surge', color: '#f97316', icon: '⚡' }
    ];
    const ch = types[Math.floor(Math.random() * types.length)];
    powerups.push({ x: Math.random() * (canvas.width - 60) + 30, y: Math.random() * (canvas.height * 0.42) + 105, radius: 18, ...ch, pulse: 0 });
}

function finishRun(reason) {
    gameRunning = false;
    isPaused = false;
    releaseAllPointers();
    if (animFrameId) {
        cancelAnimationFrame(animFrameId);
        animFrameId = null;
    }
    if (bgmInterval) {
        clearInterval(bgmInterval);
        bgmInterval = null;
    }
    endReason = reason;
    showGameOverScreen();
}

function awardDuelPointToPlayer(reasonText = '⚡ גול!') {
    const pts = (isOverdriveActive() || ball.powerShot) ? 2 : 1;
    score += pts;
    if (!comebackAwarded && opponentScore >= score + 2) {
        comebackAwarded = true;
        coins += 3;
        addFloatingText('🔥 קאמבק! +3 🪙', canvas.width / 2, canvas.height * 0.30, '#fde047');
    }
    triggerGoalOrRecordCelebration(`⚽ ${reasonText} (+${pts})`, `תוצאה ${score} : ${opponentScore}`, '#34d399');
    handleScoreChanged();
    if (score >= duelGoal) {
        playSound('levelup');
        careerStats.duelWins = (careerStats.duelWins || 0) + 1;
        updateDailyProgress('duel_win', 1, false);
        if (gameMode === 'tournament') {
            tournamentWins++;
            if (tournamentRound < 2) {
                tournamentRound++;
                saveGameData();
                finishRun('tourney_next');
            } else {
                careerStats.tourneyTrophies = (careerStats.tourneyTrophies || 0) + 1;
                saveGameData();
                finishRun('tourney_win');
            }
        } else {
            saveGameData();
            finishRun('duel_win');
        }
        return true;
    }
    resetPositions(false);
    return false;
}

function awardDuelPointToBot() {
    opponentScore++;
    playSound('fail');
    addFloatingText('👾 בוס +1', canvas.width / 2, canvas.height * 0.36, '#f87171');
    updateLevelBadge();
    updateChargeAndMissionUI();
    updateLiveScoreBoard();
    if (opponentScore >= duelGoal) {
        finishRun('duel_lose');
        return true;
    }
    resetPositions(true);
    return false;
}

function computeKickTrajectory(ballX, incomingVy = 8) {
    const cfg = getDifficultyConfig();
    const league = getActiveLeagueObj();
    const paddleCenter = player.x + player.width / 2;
    const offsetRatio = Math.max(-1, Math.min(1, (ballX - paddleCenter) / (player.width / 2)));
    const speedMag = Math.abs(player.vx);
    const isSweep = speedMag >= 7.5;
    const isSoftChip = !isSweep && speedMag < 2.2;
    const isVolley = !isSweep && incomingVy >= 8.2;
    const sweepUp = upgrades.sweepPower || 0;
    const escalation = Math.min(1.20, getEscalationFactor());
    const rainBoost = (weatherMode === 'rain' || league.rain) ? 1.05 : 0;

    let powerBase = (cfg.kickPower + sweepUp * 0.22) * league.bounceMult + rainBoost;
    if (isSoftChip) powerBase *= 0.80;
    else if (isVolley) powerBase += 1.2;
    else if (isSweep) powerBase += 1.5 + sweepUp * 0.25;

    const vy = -powerBase * escalation;
    const vx = offsetRatio * (isSweep ? 11.4 + sweepUp * 0.65 : isSoftChip ? 5.6 : 8.4) * cfg.speedScale * escalation + (isSweep ? Math.sign(player.vx) * (2.2 + sweepUp * 0.3) : 0);
    return { vx, vy, isSweep, isSoftChip, isVolley, offsetRatio };
}

function applyKickToBall(targetBall, isPrimaryBall) {
    const paddleCenter = player.x + player.width / 2;
    const distFromCenter = Math.abs(targetBall.x - paddleCenter);
    const isSweetSpot = distFromCenter <= player.width * 0.28;
    const isHeelSpin = distFromCenter >= player.width * 0.36;
    const traj = computeKickTrajectory(targetBall.x, targetBall.vy);
    const triggerPowerShot = isPrimaryBall && isOverdriveActive() && isSweetSpot;
    const isLobOverBarrier = movingObstacle && targetBall.y < movingObstacle.y && traj.vy < -17.5;
    const sweepUp = upgrades.sweepPower || 0;

    runJuggles++;
    careerStats.totalJuggles = (careerStats.totalJuggles || 0) + 1;
    updateDailyProgress('juggles', 1, false);
    checkSponsorProgress('juggle', 1);

    if (isBombMode() && isPrimaryBall) {
        if (soloTimeRemaining <= 1.5) secretStats.bombClutchSurvived = true;
        const addedTime = Math.max(2.2, 4.2 - Math.min(1.6, runJuggles * 0.035));
        soloTimeRemaining = Math.min(10.0, soloTimeRemaining + addedTime);
        updateTimerBadge();
    }

    if (isPrimaryBall) {
        lastHitMarker = {
            x: Math.max(player.x + 8, Math.min(player.x + player.width - 8, targetBall.x)),
            alpha: 1.0,
            color: traj.isSweep ? '#38bdf8' : traj.isVolley ? '#facc15' : traj.isSoftChip ? '#34d399' : '#ffffff'
        };
        targetBall.powerShot = triggerPowerShot;
        targetBall.hitFlash = 1.0;
        const dirSign = traj.isSweep ? Math.sign(player.vx) : (targetBall.x >= paddleCenter ? 1 : -1);
        targetBall.spinRate = dirSign * (traj.isSweep ? 0.42 + sweepUp * 0.04 : traj.isSoftChip ? 0.08 : isHeelSpin ? 0.34 : 0.14);
        player.recoil = isSweetSpot || isHeelSpin || triggerPowerShot || traj.isSweep || traj.isVolley ? 11 : 6;
        screenShake = Math.max(screenShake, triggerPowerShot ? 7.5 : (isFireMode || isOverdriveActive() || traj.isSweep || traj.isVolley ? 5.2 : 2.2));
        if (triggerPowerShot || isFireMode || isOverdriveActive() || traj.isSweep) hitstopFrames = 1;

        if (triggerPowerShot) {
            addFloatingText('💥 POWER SHOT!', targetBall.x, targetBall.y - 38, '#fb7185');
            playSound('firekick');
        } else if (isLobOverBarrier) {
            coins += 1;
            addFloatingText('🦅 LOB +1 🪙!', targetBall.x, targetBall.y - 38, '#c084fc');
            playSound('spin');
        } else if (traj.isSweep) {
            combo++;
            runBestCombo = Math.max(runBestCombo, combo);
            careerStats.bestCombo = Math.max(careerStats.bestCombo || 0, combo);
            checkSponsorProgress('combo', combo);
            addCharge(25 + sweepUp * 2);
            addFloatingText('⚡ SWEEP KICK!', targetBall.x, targetBall.y - 36, '#38bdf8');
            playSound('spin');
        } else if (traj.isVolley) {
            combo++;
            runBestCombo = Math.max(runBestCombo, combo);
            careerStats.bestCombo = Math.max(careerStats.bestCombo || 0, combo);
            checkSponsorProgress('combo', combo);
            addCharge(22);
            addFloatingText('🚀 VOLLEY!', targetBall.x, targetBall.y - 36, '#fde047');
            playSound('firekick');
        } else if (traj.isSoftChip) {
            addCharge(14);
            addFloatingText('🪶 CHIP', targetBall.x, targetBall.y - 32, '#34d399');
            playSound('kick');
        } else if (isHeelSpin) {
            combo++;
            runBestCombo = Math.max(runBestCombo, combo);
            careerStats.bestCombo = Math.max(careerStats.bestCombo || 0, combo);
            checkSponsorProgress('combo', combo);
            addCharge(24);
            addFloatingText('🌀 ספין +1', targetBall.x, targetBall.y - 34, '#38bdf8');
            if (isSoloMode() || isBombMode()) score += 1;
            playSound('spin');
        } else if (isSweetSpot) {
            combo++;
            runBestCombo = Math.max(runBestCombo, combo);
            careerStats.bestCombo = Math.max(careerStats.bestCombo || 0, combo);
            checkSponsorProgress('combo', combo);
            if (combo >= 5 && !isFireMode) {
                isFireMode = true;
                document.getElementById('combo-badge').classList.remove('hidden');
                addFloatingText('🔥 FIRE MODE x2!', targetBall.x, targetBall.y - 35, '#f97316');
            } else if (combo > 1) {
                addFloatingText(`COMBO x${combo}`, targetBall.x, targetBall.y - 25, '#fbbf24');
            }
            advanceMission('combo', combo, true);
            playSound(isFireMode ? 'firekick' : 'kick');
        } else {
            combo = 0;
            isFireMode = false;
            const chargeLoss = Math.max(3, 11 - (upgrades.controlFocus || 0) * 2);
            chargeMeter = Math.max(0, chargeMeter - chargeLoss);
            document.getElementById('combo-badge').classList.add('hidden');
            playSound('kick');
        }
        addCharge(isSweetSpot || traj.isSweep ? 20 : 12);
    } else {
        targetBall.hitFlash = 0.8;
        playSound('kick');
    }

    if (navigator.vibrate) try { navigator.vibrate(isFireMode ? 65 : 35); } catch {}

    const skinObj = skinsData.find(s => s.id === activeSkin) || skinsData[0];
    const sparkColor = triggerPowerShot ? '#fb7185' : traj.isSweep ? '#38bdf8' : isFireMode ? '#f97316' : skinObj.color;
    spawnHitEffect(targetBall.x, targetBall.y, sparkColor);

    const boost = triggerPowerShot ? 3.2 : ((isOverdriveActive() || isFireMode) ? 2.0 : 0);
    targetBall.vy = traj.vy - boost;
    targetBall.y = player.y - targetBall.radius - 1;
    targetBall.vx = traj.vx * (triggerPowerShot ? 1.25 : 1.0);

    if (isSoloMode() || isPracticeMode() || isBombMode()) {
        score += ((isPrimaryBall && isFireMode) ? 2 : 1) * (isOverdriveActive() ? 2 : 1) * (isHotMinuteActive() ? 2 : 1);
        advanceMission('juggles', 1, false);
        handleScoreChanged();
    } else {
        updateChargeAndMissionUI();
        saveGameData();
    }
}

function drawStadiumBackground() {
    const st = stadiumsData.find(s => s.id === activeStadium) || stadiumsData[0];
    const club = getActiveClubObj();
    const league = getActiveLeagueObj();
    const grad = ctx.createLinearGradient(0, 0, 0, canvas.height);

    if (league.id === 'beach') {
        grad.addColorStop(0, '#0369a1');
        grad.addColorStop(0.55, '#0284c7');
        grad.addColorStop(1, '#d97706');
    } else if (league.id === 'rainy') {
        grad.addColorStop(0, '#0f172a');
        grad.addColorStop(0.55, '#1e293b');
        grad.addColorStop(1, '#090d16');
    } else if (league.id === 'street') {
        grad.addColorStop(0, '#1e293b');
        grad.addColorStop(0.55, '#334155');
        grad.addColorStop(1, '#0f172a');
    } else {
        grad.addColorStop(0, st.bgTop);
        grad.addColorStop(0.5, st.bgMid);
        grad.addColorStop(1, st.bgBot);
    }

    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.save();
    ctx.strokeStyle = st.line;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(14, canvas.height / 2);
    ctx.lineTo(canvas.width - 14, canvas.height / 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(canvas.width / 2, canvas.height / 2, Math.min(54, canvas.width * 0.15), 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeRect(14, 14, canvas.width - 28, canvas.height - 28);

    if (activeClub !== 'classic_club') {
        ctx.globalAlpha = 0.08;
        ctx.fillStyle = club.primary;
        ctx.fillRect(14, canvas.height * 0.55, canvas.width - 28, canvas.height * 0.43);
        ctx.globalAlpha = 1.0;
    }

    const lightGrad = ctx.createRadialGradient(canvas.width / 2, 0, 10, canvas.width / 2, 0, canvas.height * 0.55);
    lightGrad.addColorStop(0, st.glow);
    lightGrad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = lightGrad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.restore();
}

function drawWeatherOverlay(now) {
    if (weatherMode === 'rain') {
        ctx.save();
        ctx.strokeStyle = 'rgba(125, 211, 252, 0.32)';
        ctx.lineWidth = 1.5;
        rainDrops.forEach(d => {
            d.x -= 1.2;
            d.y += d.spd;
            if (d.y > canvas.height) {
                d.y = -12;
                d.x = Math.random() * canvas.width;
            }
            if (d.x < 0) d.x = canvas.width;
            ctx.beginPath();
            ctx.moveTo(d.x, d.y);
            ctx.lineTo(d.x - 2, d.y + d.len);
            ctx.stroke();
        });
        ctx.restore();
    } else if (weatherMode === 'wind') {
        const dir = Math.sin(now * 0.004) >= 0 ? 1 : -1;
        ctx.save();
        ctx.strokeStyle = 'rgba(226, 232, 240, 0.22)';
        ctx.lineWidth = 2;
        for (let i = 0; i < 4; i++) {
            const yLine = canvas.height * (0.22 + i * 0.16);
            const shift = ((now * 0.18 * dir + i * 95) % (canvas.width + 80)) - 40;
            ctx.beginPath();
            ctx.moveTo(shift, yLine);
            ctx.lineTo(shift + 38 * dir, yLine);
            ctx.stroke();
        }
        ctx.restore();
    }
}

function drawAimPredictionArc() {
    if (combo < 3 && !isOverdriveActive()) return;
    if (ball.vy <= 0 || ball.y < player.y - 190 || ball.y > player.y) return;
    const projX = Math.max(player.x, Math.min(player.x + player.width, ball.x));
    const traj = computeKickTrajectory(projX, ball.vy);
    ctx.save();
    ctx.fillStyle = isOverdriveActive() ? 'rgba(251, 113, 133, 0.75)' : 'rgba(56, 189, 248, 0.72)';
    let px = projX;
    let py = player.y - ball.radius;
    let pvx = traj.vx;
    let pvy = traj.vy;
    for (let step = 0; step < 9; step++) {
        pvy += 0.40;
        px += pvx;
        py += pvy;
        if (px < ball.radius || px > canvas.width - ball.radius) pvx *= -0.85;
        ctx.beginPath();
        ctx.arc(px, py, Math.max(2.2, 5 - step * 0.3), 0, Math.PI * 2);
        ctx.fill();
    }
    ctx.restore();
}

function gameLoop(nowPerf) {
    if (!gameRunning || isPaused || !ctx) {
        animFrameId = null;
        return;
    }
    const now = Date.now();
    const dtSec = Math.min(0.1, Math.max(0.001, ((nowPerf || performance.now()) - lastFrameTime) / 1000));
    lastFrameTime = nowPerf || performance.now();

    player.vx = player.x - player.prevX;
    player.prevX = player.x;
    if (nearMissCooldown > 0) nearMissCooldown--;
    if (lastHitMarker) {
        lastHitMarker.alpha -= 0.055;
        if (lastHitMarker.alpha <= 0) lastHitMarker = null;
    }

    if (hitstopFrames > 0) {
        hitstopFrames--;
        animFrameId = requestAnimationFrame(gameLoop);
        return;
    }

    const cfg = getDifficultyConfig();
    const league = getActiveLeagueObj();
    const stMod = isSoloMode() ? getCurrentStageDef().mod : 'warmup';
    const clutchActive = isSoloMode() && soloTimeRemaining > 0 && soloTimeRemaining <= 10;

    if (isSoloMode()) {
        soloTimeRemaining = Math.max(0, soloTimeRemaining - dtSec);
        updateTimerBadge();
        if (soloTimeRemaining <= 0) {
            playSound('fail');
            finishRun('timeup');
            return;
        }
    } else if (isBombMode()) {
        soloTimeRemaining = Math.max(0, soloTimeRemaining - dtSec);
        updateTimerBadge();
        if (soloTimeRemaining <= 0) {
            playSound('fail');
            finishRun('bomb_exploded');
            return;
        }
    }

    if (isOverdriveActive()) updateChargeAndMissionUI();
    if (player.recoil > 0) player.recoil = Math.max(0, player.recoil - 1.1);
    if (screenShake > 0) screenShake = Math.max(0, screenShake - 0.6);
    if (ball.hitFlash > 0) ball.hitFlash = Math.max(0, ball.hitFlash - 0.12);

    if (levelUpBanner) {
        const elapsed = now - levelUpBanner.createdAt;
        if (elapsed >= levelUpBanner.duration) {
            levelUpBanner = null;
        } else {
            const p = elapsed / levelUpBanner.duration;
            levelUpBanner.scale = p < 0.2 ? 0.8 + (p / 0.2) * 0.25 : 1.05 - ((p - 0.2) / 0.8) * 0.05;
            levelUpBanner.alpha = p > 0.65 ? Math.max(0, 1 - ((p - 0.65) / 0.35)) : 1.0;
        }
    }

    player.baseWidth = getBasePlayerWidth();
    player.width = now < widePaddleEnd ? player.baseWidth * 1.42 : player.baseWidth;
    const surgeBoost = now < ballSurgeEnd ? 1.18 : 1.0;
    const moveScale = (now < slowMoEnd ? 0.66 : 1.0) * cfg.speedScale * surgeBoost * Math.min(1.26, getEscalationFactor()) * (clutchActive ? 1.06 : 1.0);
    const gravScale = (now < slowMoEnd ? 0.66 : 1.0) * cfg.gravityScale * surgeBoost * Math.min(1.22, getEscalationFactor()) * (clutchActive ? 1.05 : 1.0);

    if (++powerupTimer > 520 && powerups.length < 1) {
        spawnPowerup();
        powerupTimer = 0;
    }

    if (isSoloMode()) {
        hazardTimer++;
        if (currentLevel >= 2 && !goldenTarget && hazardTimer % 460 === 0) spawnGoldenTarget();
        if (currentLevel >= 3 && !hazardCard && hazardTimer % 640 === 320) spawnHazardCard();
        if (!bonusGate) {
            if (--gateCooldown <= 0) {
                spawnBonusGate();
                gateCooldown = stMod === 'turbo_gate' ? 420 : 720;
            }
        } else {
            bonusGate.life--;
            bonusGate.x += bonusGate.vx * moveScale;
            if (bonusGate.x < 16) {
                bonusGate.x = 16;
                bonusGate.vx = Math.abs(bonusGate.vx);
            } else if (bonusGate.x + bonusGate.width > canvas.width - 16) {
                bonusGate.x = canvas.width - 16 - bonusGate.width;
                bonusGate.vx = -Math.abs(bonusGate.vx);
            }

            const withinX = ball.x > bonusGate.x && ball.x < bonusGate.x + bonusGate.width;
            const crossedGate = (ball.prevY >= bonusGate.y && ball.y <= bonusGate.y + bonusGate.height) ||
                (ball.prevY <= bonusGate.y + bonusGate.height && ball.y >= bonusGate.y);
            if (withinX && crossedGate) {
                playSound('powerup');
                const gPts = isHotMinuteActive() ? 6 : 4;
                const gCoins = Math.round((isHotMinuteActive() ? 5 : 3) * getCycleInfo().theme.coinMult);
                score += gPts;
                coins += gCoins;
                addCharge(25);
                saveGameData();
                handleScoreChanged();
                addFloatingText(`🥅 +${gPts} | +${gCoins} 🪙`, bonusGate.x + bonusGate.width / 2, bonusGate.y - 10, '#34d399');
                bonusGate = null;
            } else if (bonusGate.life <= 0) {
                bonusGate = null;
            }
        }
    }

    if (isSoloMode() || isPracticeMode() || isBombMode()) {
        const wantedTargets = (isSoloMode() && (stMod === 'double_targets' || stMod === 'sprint_targets' || stMod === 'champions_finale' || clutchActive)) ? 2 : 1;
        const spawnRate = getCycleInfo().theme.id === 'targets_rush' ? 0.75 : 1.0;
        if (bonusTargets.length < wantedTargets && ++targetCooldown > Math.round((bonusTargets.length === 0 ? 90 : 45) * spawnRate)) {
            spawnSingleBonusTarget(chainStep);
            targetCooldown = 0;
        }

        for (let tIdx = bonusTargets.length - 1; tIdx >= 0; tIdx--) {
            const bt = bonusTargets[tIdx];
            bt.pulse += 0.08;
            bt.x += bt.vx * moveScale;
            if (bt.x - bt.radius < 12) {
                bt.x = 12 + bt.radius;
                bt.vx *= -1;
            } else if (bt.x + bt.radius > canvas.width - 12) {
                bt.x = canvas.width - 12 - bt.radius;
                bt.vx *= -1;
            }

            const distTarget = Math.hypot(ball.x - bt.x, ball.y - bt.y);
            if (distTarget < ball.radius + bt.radius) {
                playSound('target');
                checkSponsorProgress('target_hit', 1);
                const hotMult = isHotMinuteActive() ? 2 : 1;
                const cycMult = getCycleInfo().theme.coinMult;
                const chainBonus = bt.chain || 1;
                const targetPts = (2 + chainBonus) * (isOverdriveActive() ? 2 : 1) * hotMult;
                const targetCoins = Math.max(1, Math.round((1 + chainBonus) * hotMult * cycMult));
                score += targetPts;
                coins += targetCoins;
                if (isSoloMode()) {
                    soloTimeRemaining = Math.min(90, soloTimeRemaining + (bt.fast || clutchActive ? 4 : 2));
                    if (!stageTaskRewarded) {
                        stageTaskHits++;
                        if (stageTaskHits >= stageTaskTarget) {
                            stageTaskRewarded = true;
                            coins += 3;
                            addFloatingText('🏅 יעד שלב הושלם! +3 🪙', canvas.width / 2, canvas.height * 0.28, '#34d399');
                        }
                    }
                    updateStageTrackUI();
                } else if (isBombMode()) {
                    soloTimeRemaining = Math.min(10.0, soloTimeRemaining + 2.5);
                }
                updateTimerBadge();
                addCharge(32);
                advanceMission('targets', 1, false);
                saveGameData();
                handleScoreChanged();
                addFloatingText(`🔗 #${chainBonus} +${targetPts} | +${targetCoins} 🪙`, bt.x, bt.y - 10, '#fde047');
                pushParticles(Array.from({ length: 12 }, (_, i) => ({
                    x: bt.x, y: bt.y, vx: (Math.random() - 0.5) * 11, vy: (Math.random() - 0.5) * 11,
                    life: 1.0, color: i % 2 === 0 ? '#fde047' : '#f43f5e'
                })));
                chainStep = chainStep >= 3 ? 1 : chainStep + 1;
                bonusTargets.splice(tIdx, 1);
                spawnSingleBonusTarget(chainStep);
                targetCooldown = 0;
            } else if (distTarget < ball.radius + bt.radius + 13 && nearMissCooldown === 0) {
                nearMissCooldown = 48;
                addFloatingText(translations[lang].nearTargetMsg, bt.x, bt.y - 22, '#e2e8f0');
            }
        }

        if (goldenTarget) {
            goldenTarget.pulse += 0.1;
            goldenTarget.x += goldenTarget.vx * moveScale;
            if (goldenTarget.x - goldenTarget.radius < 14 || goldenTarget.x + goldenTarget.radius > canvas.width - 14) goldenTarget.vx *= -1;
            if (Math.hypot(ball.x - goldenTarget.x, ball.y - goldenTarget.y) < ball.radius + goldenTarget.radius) {
                playSound('powerup');
                const gCoins = Math.round(6 * getCycleInfo().theme.coinMult);
                score += 5;
                coins += gCoins;
                if (isSoloMode()) soloTimeRemaining = Math.min(90, soloTimeRemaining + 4);
                updateTimerBadge();
                addCharge(45);
                saveGameData();
                handleScoreChanged();
                addFloatingText(`🌟 +5 | +${gCoins} 🪙 | +4s`, goldenTarget.x, goldenTarget.y - 12, '#fde047');
                goldenTarget = null;
            }
        }

        if (hazardCard) {
            if (--hazardCard.life <= 0) {
                hazardCard = null;
            } else if (Math.hypot(ball.x - hazardCard.x, ball.y - hazardCard.y) < ball.radius + hazardCard.radius) {
                playSound('hazard');
                screenShake = Math.max(screenShake, 6.5);
                combo = 0;
                isFireMode = false;
                document.getElementById('combo-badge').classList.add('hidden');
                if (isSoloMode()) {
                    soloTimeRemaining = Math.max(0, soloTimeRemaining - 4);
                    updateTimerBadge();
                }
                addFloatingText('🟥 -4s & COMBO RESET', hazardCard.x, hazardCard.y - 12, '#ef4444');
                hazardCard = null;
            }
        }

        if (movingObstacle) {
            movingObstacle.x += movingObstacle.vx * moveScale;
            if (movingObstacle.x < 10) {
                movingObstacle.x = 10;
                movingObstacle.vx = Math.abs(movingObstacle.vx);
            } else if (movingObstacle.x + movingObstacle.width > canvas.width - 10) {
                movingObstacle.x = canvas.width - 10 - movingObstacle.width;
                movingObstacle.vx = -Math.abs(movingObstacle.vx);
            }

            const cx = Math.max(movingObstacle.x, Math.min(ball.x, movingObstacle.x + movingObstacle.width));
            const cy = Math.max(movingObstacle.y, Math.min(ball.y, movingObstacle.y + movingObstacle.height));
            if ((ball.x - cx) ** 2 + (ball.y - cy) ** 2 < ball.radius ** 2) {
                playSound('kick');
                if (ball.y < movingObstacle.y + movingObstacle.height / 2) {
                    ball.vy = -Math.abs(ball.vy) * 0.9 - 3;
                    ball.y = movingObstacle.y - ball.radius - 1;
                } else {
                    ball.vy = Math.abs(ball.vy) * 0.9 + 3;
                    ball.y = movingObstacle.y + movingObstacle.height + ball.radius + 1;
                }
                ball.vx += (ball.x - (movingObstacle.x + movingObstacle.width / 2)) * 0.14;
                addFloatingText('⚡ הסטה!', ball.x, ball.y - 18, '#a855f7');
            }
        }
    }

    if (league.windForce > 0 || weatherMode === 'wind' || (isSoloMode() && (stMod === 'crosswind' || stMod === 'storm_barrier' || stMod === 'champions_finale'))) {
        const windStrength = Math.max(league.windForce || 0, weatherMode === 'wind' ? 0.095 : 0.085);
        ball.vx += Math.sin(now * 0.0035) * windStrength * moveScale;
    }

    ball.prevY = ball.y;
    ball.vy += 0.40 * gravScale;
    ball.vx += ball.spinRate * 0.34 * moveScale;
    ball.x += ball.vx * moveScale;
    ball.y += ball.vy * moveScale;
    ball.vx *= 0.99;
    ball.spinRate *= 0.988;
    ball.rot += ball.vx * 0.04 + ball.spinRate * 1.4;

    if (Math.hypot(ball.vx, ball.vy) > 6.5 || Math.abs(ball.spinRate) > 0.12 || isFireMode || isOverdriveActive() || ball.powerShot) {
        const trailBoost = 1 + (upgrades.sweepPower || 0) * 0.08;
        ballTrail.push({
            x: ball.x,
            y: ball.y,
            r: ball.radius * (ball.powerShot || isOverdriveActive() ? 0.95 : 0.70) * trailBoost,
            alpha: ball.powerShot || isOverdriveActive() ? 0.68 : 0.38
        });
        const maxTrail = (ball.powerShot || isOverdriveActive() ? 9 : 5) + Math.min(3, upgrades.sweepPower || 0);
        while (ballTrail.length > maxTrail) ballTrail.shift();
    }

    if ((isFireMode || isOverdriveActive() || ball.powerShot) && particles.length < MAX_PARTICLES) {
        particles.push({
            x: ball.x + (Math.random() - 0.5) * 12,
            y: ball.y + (Math.random() - 0.5) * 12,
            vx: (Math.random() - 0.5) * 2,
            vy: (Math.random() - 0.5) * 2,
            life: 0.7,
            color: ball.powerShot ? '#fb7185' : isOverdriveActive() ? '#f43f5e' : '#f97316'
        });
    }

    if (ball.x - ball.radius < 0) {
        ball.x = ball.radius;
        ball.vx *= -0.85;
        checkSponsorProgress('wall_hit', 1);
        secretStats.wallBouncesInRun++;
        secretStats.maxWallBounceStreak = Math.max(secretStats.maxWallBounceStreak || 0, secretStats.wallBouncesInRun);
    }
    if (ball.x + ball.radius > canvas.width) {
        ball.x = canvas.width - ball.radius;
        ball.vx *= -0.85;
        checkSponsorProgress('wall_hit', 1);
        secretStats.wallBouncesInRun++;
        secretStats.maxWallBounceStreak = Math.max(secretStats.maxWallBounceStreak || 0, secretStats.wallBouncesInRun);
    }

    if ((isSoloMode() || isPracticeMode() || isBombMode()) && extraSoloBall) {
        extraSoloBall.vy += 0.36 * gravScale;
        extraSoloBall.x += extraSoloBall.vx * moveScale;
        extraSoloBall.y += extraSoloBall.vy * moveScale;
        extraSoloBall.vx *= 0.99;
        extraSoloBall.rot += extraSoloBall.vx * 0.05 + (extraSoloBall.spinRate || 0);
        if (extraSoloBall.x - extraSoloBall.radius < 0) {
            extraSoloBall.x = extraSoloBall.radius;
            extraSoloBall.vx *= -0.85;
        } else if (extraSoloBall.x + extraSoloBall.radius > canvas.width) {
            extraSoloBall.x = canvas.width - extraSoloBall.radius;
            extraSoloBall.vx *= -0.85;
        }
        if (extraSoloBall.y + extraSoloBall.radius >= player.y && extraSoloBall.y - extraSoloBall.radius <= player.y + player.height + 10 &&
            extraSoloBall.x >= player.x - 22 && extraSoloBall.x <= player.x + player.width + 22 && extraSoloBall.vy > 0) {
            applyKickToBall(extraSoloBall, false);
        }
        if (extraSoloBall && extraSoloBall.y > canvas.height + 40) {
            extraSoloBall = null;
            if (stMod === 'dual_balls' || stMod === 'champions_finale') ensureExtraSoloBall(true);
        }
    }

    for (let i = powerups.length - 1; i >= 0; i--) {
        const pw = powerups[i];
        pw.pulse += 0.08;
        if (Math.hypot(ball.x - pw.x, ball.y - pw.y) < ball.radius + pw.radius) {
            playSound('powerup');
            if (pw.type === 'wide') {
                widePaddleEnd = now + 8000;
                addFloatingText('↔️ מחבט ענק!', pw.x, pw.y, '#10b981');
            } else if (pw.type === 'coin') {
                coins += 5;
                saveGameData();
                addFloatingText('+5 🪙', pw.x, pw.y, '#fbbf24');
            } else if (pw.type === 'surge') {
                ballSurgeEnd = now + 5500;
                addFloatingText('⚡ כדור מהיר!', pw.x, pw.y, '#fb923c');
            } else {
                slowMoEnd = now + 6000;
                addFloatingText('❄️ הילוך איטי!', pw.x, pw.y, '#38bdf8');
            }
            powerups.splice(i, 1);
        }
    }

    const crossedPaddlePlane = (ball.prevY + ball.radius <= player.y + 8) && (ball.y + ball.radius >= player.y);
    const insidePaddleBand = (ball.y + ball.radius >= player.y) && (ball.y - ball.radius <= player.y + player.height + 8);
    if ((crossedPaddlePlane || insidePaddleBand) && ball.x >= player.x - 22 && ball.x <= player.x + player.width + 22 && ball.vy > 0) {
        applyKickToBall(ball, true);
    }

    if (isDuelMode()) {
        if (--bot.specialCooldown <= 0) {
            bot.specialUntil = now + 2200;
            bot.specialCooldown = 360;
            const tag = currentBotStyle === 'aggressive' ? '⚡ הסתערות בוס!' : currentBotStyle === 'technical' ? '🌀 ספין בוס!' : '🛡️ חומת בוס!';
            addFloatingText(tag, canvas.width / 2, 106, '#fbbf24');
        }
        const botSpecialActive = now < bot.specialUntil;
        bot.width = (difficulty === 'hard' ? 96 : difficulty === 'easy' ? 78 : 88) * (botSpecialActive && currentBotStyle === 'guardian' ? 1.45 : 1.0);
        bot.y = botSpecialActive && currentBotStyle === 'aggressive' ? 78 : bot.baseY;

        const roundFactor = gameMode === 'tournament' ? 1 + tournamentRound * 0.16 : 1;
        const styleTrackMult = currentBotStyle === 'technical' ? 1.25 : currentBotStyle === 'guardian' ? 1.12 : 0.96;
        const styleCapMult = currentBotStyle === 'aggressive' ? 1.28 : currentBotStyle === 'guardian' ? 0.96 : 1.08;
        const waveBias = currentBotStyle === 'technical' ? Math.sin(now * 0.005) * 14 : 0;
        const cap = cfg.botSpeedCap * roundFactor * styleCapMult;
        const stepX = Math.max(-cap, Math.min(cap, ((ball.x + waveBias) - bot.width / 2 - bot.x) * cfg.botTrack * roundFactor * styleTrackMult));
        bot.x = Math.max(0, Math.min(canvas.width - bot.width, bot.x + stepX));

        if (
            ball.y - ball.radius <= bot.y + bot.height + 10 &&
            ball.y + ball.radius >= bot.y &&
            ball.x >= bot.x - 18 &&
            ball.x <= bot.x + bot.width + 18 &&
            ball.vy < 0
        ) {
            playSound('kick');
            spawnHitEffect(ball.x, ball.y, '#6366f1');
            const aimSpread = currentBotStyle === 'technical' ? 1.75 : difficulty === 'hard' ? 1.15 : difficulty === 'easy' ? 1.55 : 1.38;
            ball.powerShot = false;
            ball.spinRate = (currentBotStyle === 'technical' || botSpecialActive) ? (Math.random() > 0.5 ? 0.28 : -0.28) : 0;
            const aggMult = currentBotStyle === 'aggressive' ? (botSpecialActive ? 1.28 : 1.16) : 1.0;
            ball.vy = Math.abs(cfg.kickPower * 0.44 * aggMult * Math.min(1.20, 1 + tournamentRound * 0.06));
            ball.y = bot.y + bot.height + ball.radius + 1;
            ball.vx = (Math.random() - 0.5) * aimSpread * 7.4 * cfg.speedScale;
        }
        if (ball.y < -35) {
            if (awardDuelPointToPlayer('גול!')) return;
        } else if (ball.y > canvas.height + 40) {
            if (awardDuelPointToBot()) return;
        }
    } else if (ball.y > canvas.height + 40) {
        if (isPracticeMode()) {
            combo = 0;
            isFireMode = false;
            ball.powerShot = false;
            ball.spinRate = 0;
            document.getElementById('combo-badge').classList.add('hidden');
            resetPositions(false);
            addFloatingText('🏋️ המשך אימון!', canvas.width / 2, canvas.height * 0.45, '#2dd4bf');
        } else if (isBombMode()) {
            playSound('fail');
            finishRun('bomb_exploded');
            return;
        } else {
            playSound('fail');
            finishRun('fall');
            return;
        }
    }

    ctx.save();
    if (screenShake > 0) ctx.translate((Math.random() - 0.5) * screenShake, (Math.random() - 0.5) * screenShake);
    drawStadiumBackground();
    drawWeatherOverlay(now);

    if (clutchActive) {
        const pulseA = 0.35 + Math.sin(now * 0.016) * 0.25;
        ctx.strokeStyle = `rgba(244, 63, 94, ${pulseA.toFixed(2)})`;
        ctx.lineWidth = 6;
        ctx.strokeRect(3, 3, canvas.width - 6, canvas.height - 6);
    } else if (isHotMinuteActive()) {
        ctx.strokeStyle = 'rgba(250, 204, 21, 0.55)';
        ctx.lineWidth = 5;
        ctx.strokeRect(4, 4, canvas.width - 8, canvas.height - 8);
    }

    if (isSoloMode() && (stMod === 'crosswind' || stMod === 'storm_barrier' || stMod === 'champions_finale')) {
        ctx.fillStyle = 'rgba(226, 232, 240, 0.72)';
        ctx.font = 'bold 13px Rubik, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(Math.sin(now * 0.003) >= 0 ? '💨 >>>' : '<<< 💨', canvas.width / 2, 74);
    }

    if (bonusGate) {
        ctx.strokeStyle = '#34d399';
        ctx.lineWidth = 3;
        ctx.setLineDash([6, 4]);
        ctx.strokeRect(bonusGate.x, bonusGate.y, bonusGate.width, bonusGate.height);
        ctx.setLineDash([]);
        ctx.fillStyle = 'rgba(16, 185, 129, 0.14)';
        ctx.fillRect(bonusGate.x, bonusGate.y, bonusGate.width, bonusGate.height);
        ctx.fillStyle = '#a7f3d0';
        ctx.font = 'bold 11px Rubik, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('🥅 שער בונוס', bonusGate.x + bonusGate.width / 2, bonusGate.y - 5);
    }

    if (isSoloMode() || isPracticeMode() || isBombMode()) {
        bonusTargets.forEach(bt => {
            ctx.beginPath();
            ctx.arc(bt.x, bt.y, bt.radius + Math.sin(bt.pulse) * 3, 0, Math.PI * 2);
            ctx.fillStyle = bt.fast ? 'rgba(250, 204, 21, 0.24)' : 'rgba(244, 63, 94, 0.18)';
            ctx.fill();
            ctx.lineWidth = bt.fast ? 3.5 : 3;
            ctx.strokeStyle = bt.fast ? '#facc15' : '#f43f5e';
            ctx.stroke();
            ctx.font = 'bold 13px Rubik, sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillStyle = '#ffffff';
            ctx.fillText(`${bt.fast ? '⚡' : '🎯'}${bt.chain || 1}`, bt.x, bt.y);
        });
        if (goldenTarget) {
            ctx.beginPath();
            ctx.arc(goldenTarget.x, goldenTarget.y, goldenTarget.radius + Math.sin(goldenTarget.pulse) * 3, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(250, 204, 21, 0.25)';
            ctx.fill();
            ctx.lineWidth = 3;
            ctx.strokeStyle = '#facc15';
            ctx.stroke();
            ctx.font = '16px sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('🌟', goldenTarget.x, goldenTarget.y);
        }
        if (hazardCard) {
            ctx.beginPath();
            ctx.arc(hazardCard.x, hazardCard.y, hazardCard.radius, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(239, 68, 68, 0.25)';
            ctx.fill();
            ctx.lineWidth = 2.5;
            ctx.strokeStyle = '#ef4444';
            ctx.stroke();
            ctx.font = '15px sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('🟥', hazardCard.x, hazardCard.y);
        }
        if (movingObstacle) {
            ctx.fillStyle = '#a855f7';
            ctx.beginPath();
            ctx.roundRect(movingObstacle.x, movingObstacle.y, movingObstacle.width, movingObstacle.height, 8);
            ctx.fill();
        }
    }

    powerups.forEach(pw => {
        ctx.beginPath();
        ctx.arc(pw.x, pw.y, pw.radius + Math.sin(pw.pulse) * 3, 0, Math.PI * 2);
        ctx.fillStyle = pw.color + '33';
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = pw.color;
        ctx.stroke();
        ctx.font = '18px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(pw.icon, pw.x, pw.y);
    });

    drawAimPredictionArc();

    for (let i = shockwaves.length - 1; i >= 0; i--) {
        const sw = shockwaves[i];
        sw.r += 3.2;
        sw.alpha -= 0.055;
        if (sw.alpha <= 0 || sw.r >= sw.maxR) {
            shockwaves.splice(i, 1);
        } else {
            ctx.save();
            ctx.globalAlpha = Math.max(0, sw.alpha);
            ctx.strokeStyle = sw.color;
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.arc(sw.x, sw.y, sw.r, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
        }
    }

    for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.life -= 0.04;
        if (p.life <= 0) {
            particles.splice(i, 1);
        } else {
            ctx.globalAlpha = p.life;
            ctx.fillStyle = p.color;
            ctx.beginPath();
            ctx.arc(p.x, p.y, isFireMode ? 5 : 4, 0, Math.PI * 2);
            ctx.fill();
            ctx.globalAlpha = 1.0;
        }
    }

    const skinObj = skinsData.find(s => s.id === activeSkin) || skinsData[0];
    const trailColor = isBombMode() && soloTimeRemaining <= 3.5 ? '#ef4444' : (ball.powerShot ? '#fb7185' : isOverdriveActive() ? '#f43f5e' : isFireMode ? '#f97316' : skinObj.color);
    ballTrail.forEach((tr, idx) => {
        const ratio = (idx + 1) / ballTrail.length;
        ctx.globalAlpha = tr.alpha * ratio * 0.65;
        ctx.fillStyle = trailColor;
        ctx.beginPath();
        ctx.arc(tr.x, tr.y, tr.r * ratio, 0, Math.PI * 2);
        ctx.fill();
    });
    ctx.globalAlpha = 1.0;

    const paddleObj = paddlesData.find(p => p.id === activePaddle) || paddlesData[0];
    const clubObj = getActiveClubObj();
    const paddleMainColor = now < widePaddleEnd ? '#34d399' : (activePaddle === 'emerald_classic' && activeClub !== 'classic_club' ? clubObj.primary : paddleObj.color);
    const paddleAccentColor = activePaddle === 'emerald_classic' && activeClub !== 'classic_club' ? clubObj.secondary : paddleObj.accent;
    const drawPlayerY = player.y + player.recoil;
    ctx.fillStyle = paddleMainColor;
    ctx.beginPath();
    ctx.roundRect(player.x, drawPlayerY, player.width, player.height, 12);
    ctx.fill();
    ctx.fillStyle = paddleAccentColor;
    ctx.beginPath();
    ctx.roundRect(player.x + player.width * 0.3, drawPlayerY + 3, player.width * 0.4, 4, 2);
    ctx.fill();

    if (lastHitMarker) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, lastHitMarker.alpha);
        ctx.fillStyle = lastHitMarker.color;
        ctx.beginPath();
        ctx.arc(lastHitMarker.x, drawPlayerY + 3, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }

    if (now < widePaddleEnd || now < slowMoEnd || now < ballSurgeEnd) {
        const isWide = now < widePaddleEnd;
        const isSurge = !isWide && now < ballSurgeEnd;
        ctx.fillStyle = isWide ? '#34d399' : isSurge ? '#fb923c' : '#38bdf8';
        const totalDur = isWide ? 8000 : isSurge ? 5500 : 6000;
        const endTs = isWide ? widePaddleEnd : isSurge ? ballSurgeEnd : slowMoEnd;
        ctx.fillRect(player.x, drawPlayerY - 6, player.width * Math.max(0, Math.min(1, (endTs - now) / totalDur)), 3);
    }

    if (isDuelMode()) {
        const botSpecial = now < bot.specialUntil;
        if (botSpecial) {
            ctx.strokeStyle = 'rgba(251, 191, 36, 0.65)';
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.roundRect(bot.x - 4, bot.y - 4, bot.width + 8, bot.height + 8, 15);
            ctx.stroke();
        }
        ctx.fillStyle = botSpecial ? '#f59e0b' : '#6366f1';
        ctx.beginPath();
        ctx.roundRect(bot.x, bot.y, bot.width, bot.height, 12);
        ctx.fill();
    }

    if ((isSoloMode() || isPracticeMode() || isBombMode()) && extraSoloBall) {
        ctx.save();
        ctx.translate(extraSoloBall.x, extraSoloBall.y);
        ctx.rotate(extraSoloBall.rot);
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.arc(0, 0, extraSoloBall.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }

    ctx.save();
    ctx.translate(ball.x, ball.y);
    ctx.rotate(ball.rot);
    const rScale = 1 + ball.hitFlash * 0.16;
    ctx.scale(rScale, rScale);
    ctx.fillStyle = ball.hitFlash > 0.35 ? '#ffffff' : trailColor;
    ctx.beginPath();
    ctx.arc(0, 0, ball.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.45)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-ball.radius * 0.72, 0);
    ctx.lineTo(ball.radius * 0.72, 0);
    ctx.moveTo(0, -ball.radius * 0.72);
    ctx.lineTo(0, ball.radius * 0.72);
    ctx.stroke();
    if (isBombMode()) {
        ctx.fillStyle = '#0f172a';
        ctx.font = '900 12px Rubik, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('💣', 0, 0);
    }
    ctx.restore();

    for (let i = floatingTexts.length - 1; i >= 0; i--) {
        const ft = floatingTexts[i];
        ft.y -= 1.2;
        ft.life -= 0.02;
        if (ft.life <= 0) {
            floatingTexts.splice(i, 1);
        } else {
            ctx.globalAlpha = ft.life;
            ctx.fillStyle = ft.color;
            ctx.font = 'bold 16px Rubik, sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(ft.text, ft.x, ft.y);
            ctx.globalAlpha = 1.0;
        }
    }

    if (levelUpBanner) {
        ctx.save();
        ctx.globalAlpha = levelUpBanner.alpha;
        ctx.translate(canvas.width / 2, canvas.height * 0.36);
        ctx.scale(levelUpBanner.scale, levelUpBanner.scale);
        const boxW = Math.min(canvas.width - 28, 320);
        const boxH = 88;
        ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
        ctx.strokeStyle = '#34d399';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.roundRect(-boxW / 2, -boxH / 2, boxW, boxH, 20);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#fbbf24';
        ctx.font = '900 24px Rubik, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(levelUpBanner.phrase, 0, -10);
        ctx.fillStyle = '#34d399';
        ctx.font = 'bold 15px Rubik, sans-serif';
        ctx.fillText(`⭐ ${levelUpBanner.sub} ⭐`, 0, 20);
        ctx.restore();
    }

    ctx.restore();
    animFrameId = requestAnimationFrame(gameLoop);
}
let activeShopTab = 'upgrades';

function switchShopTab(tab) {
    activeShopTab = tab;
    ['upgrades', 'clubs', 'skins', 'paddles', 'fx', 'stadiums', 'songs'].forEach(t => {
        const btn = document.getElementById(`tab-${t}-btn`);
        if (!btn) return;
        const active = t === tab;
        btn.className = active
            ? 'py-2 px-2.5 rounded-xl text-xs font-bold bg-indigo-600 text-white shrink-0'
            : 'py-2 px-2.5 rounded-xl text-xs font-bold bg-slate-800 text-slate-300 shrink-0';
    });
    renderShopItems();
}

function getUpgradeCost(up) {
    const lvl = upgrades[up.key] || 0;
    return up.basePrice + lvl * up.stepPrice;
}

function buyUpgrade(key) {
    const up = upgradesData.find(u => u.key === key);
    if (!up) return;
    const curLvl = upgrades[key] || 0;
    if (curLvl >= 5) return;
    const cost = getUpgradeCost(up);
    if (coins < cost) {
        playSound('fail');
        addFloatingText(translations[lang].notEnoughCoins, canvas.width / 2, canvas.height / 2, '#f87171');
        return;
    }
    coins -= cost;
    upgrades[key] = curLvl + 1;
    playSound('powerup');
    saveGameData();
    renderShopItems();
}

function buyOrEquip(category, id) {
    const map = {
        clubs: [clubsData, unlockedClubs, 'juggle_active_club', v => { activeClub = v; }],
        skins: [skinsData, unlockedSkins, 'juggle_active_skin', v => { activeSkin = v; }],
        paddles: [paddlesData, unlockedPaddles, 'juggle_active_paddle', v => { activePaddle = v; }],
        fx: [fxData, unlockedFx, 'juggle_active_fx', v => { activeFx = v; }],
        stadiums: [stadiumsData, unlockedStadiums, 'juggle_active_stadium', v => { activeStadium = v; }],
        songs: [songsData, unlockedSongs, 'juggle_active_song', v => { activeSong = v; }]
    };
    const entry = map[category];
    if (!entry) return;
    const [list, unlocked, storageKey, setter] = entry;
    const item = list.find(x => x.id === id);
    if (!item) return;
    const t = translations[lang];

    if (unlocked.includes(id)) {
        setter(id);
        safeStorage.set(storageKey, id);
        playSound('kick');
        saveGameData();
        renderShopItems();
        if (category === 'songs' && gameRunning && !isPaused) startBGM();
        return;
    }

    if (coins >= item.price) {
        coins -= item.price;
        unlocked.push(id);
        setter(id);
        safeStorage.set(storageKey, id);
        playSound('powerup');
        saveGameData();
        renderShopItems();
        if (category === 'songs' && gameRunning && !isPaused) startBGM();
    } else {
        playSound('fail');
        addFloatingText(t.notEnoughCoins, canvas.width / 2, canvas.height / 2, '#f87171');
    }
}

function renderShopItems() {
    const t = translations[lang];
    const container = document.getElementById('shop-items-container');
    const coinEl = document.getElementById('shop-coins');
    if (coinEl) coinEl.innerText = coins;
    if (!container) return;
    container.innerHTML = '';

    if (activeShopTab === 'upgrades') {
        upgradesData.forEach(up => {
            const lvl = upgrades[up.key] || 0;
            const maxed = lvl >= 5;
            const cost = getUpgradeCost(up);
            const canAfford = !maxed && coins >= cost;
            const card = document.createElement('div');
            card.className = 'p-3.5 rounded-2xl bg-slate-800/80 border border-slate-700/70 flex items-center justify-between gap-2';
            const btnClass = maxed
                ? 'px-3 py-2 rounded-xl text-xs font-black bg-emerald-950/80 text-emerald-300 border border-emerald-500/40 shrink-0'
                : canAfford
                ? 'px-3 py-2 rounded-xl text-xs font-black bg-amber-500 hover:bg-amber-400 text-slate-950 shrink-0 cursor-pointer'
                : 'px-3 py-2 rounded-xl text-xs font-bold bg-slate-700 text-slate-400 shrink-0 opacity-70';
            card.innerHTML = `<div class="flex items-center gap-3 min-w-0"><span class="text-2xl shrink-0">${up.icon}</span><div class="flex flex-col min-w-0"><span class="font-bold text-sm text-white truncate">${up.name[lang] || up.name.en} (${lvl}/5)</span><span class="text-[11px] text-slate-400">${up.desc[lang] || up.desc.en}</span></div></div><button class="${btnClass}">${maxed ? t.maxed : `${t.buy} •${cost} 🪙`}</button>`;
            const btn = card.querySelector('button');
            if (!maxed) btn.onclick = () => buyUpgrade(up.key);
            container.appendChild(card);
        });
        return;
    }

    const catMap = {
        clubs: [clubsData, unlockedClubs, activeClub],
        skins: [skinsData, unlockedSkins, activeSkin],
        paddles: [paddlesData, unlockedPaddles, activePaddle],
        fx: [fxData, unlockedFx, activeFx],
        stadiums: [stadiumsData, unlockedStadiums, activeStadium],
        songs: [songsData, unlockedSongs, activeSong]
    };
    const [list, unlocked, activeId] = catMap[activeShopTab] || catMap.skins;

    list.forEach(item => {
        const isUnlocked = unlocked.includes(item.id);
        const isEquipped = activeId === item.id;
        const canAfford = coins >= item.price;
        const preview = activeShopTab === 'clubs'
            ? `<span class="w-8 h-8 rounded-full flex items-center justify-center text-base border border-white/20 shrink-0" style="background:${item.primary}">${item.badge}</span>`
            : activeShopTab === 'fx'
            ? `<span class="w-8 h-8 rounded-full flex items-center justify-center text-base shrink-0" style="background:${item.color}33;border:1px solid ${item.color}">${item.icon}</span>`
            : activeShopTab === 'paddles'
            ? `<span class="w-9 h-4 rounded-full border border-white/20 shrink-0" style="background:${item.color}"></span>`
            : activeShopTab === 'stadiums'
            ? `<span class="w-8 h-8 rounded-xl border border-white/20 shrink-0" style="background:linear-gradient(135deg,${item.bgTop},${item.bgMid})"></span>`
            : activeShopTab === 'songs'
            ? `<span class="w-8 h-8 rounded-xl bg-indigo-950 border border-indigo-500/40 flex items-center justify-center text-sm shrink-0">🎵</span>`
            : `<span class="w-7 h-7 rounded-full border border-white/20 shrink-0" style="background:${item.color}"></span>`;

        const card = document.createElement('div');
        card.className = 'p-3 rounded-2xl bg-slate-800/80 border border-slate-700/70 flex items-center justify-between gap-2';
        const btnClass = isEquipped
            ? 'px-3 py-2 rounded-xl text-xs font-black bg-emerald-600/30 text-emerald-300 border border-emerald-500/40 shrink-0'
            : isUnlocked
            ? 'px-3 py-2 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white shrink-0 cursor-pointer'
            : canAfford
            ? 'px-3 py-2 rounded-xl text-xs font-black bg-amber-500 hover:bg-amber-400 text-slate-950 shrink-0 cursor-pointer'
            : 'px-3 py-2 rounded-xl text-xs font-bold bg-slate-700 text-slate-400 shrink-0 opacity-70';
        const label = isEquipped ? t.equipped : isUnlocked ? t.equip : `${t.buy} • ${item.price} 🪙`;
        card.innerHTML = `<div class="flex items-center gap-3 min-w-0">${preview}<span class="font-bold text-sm text-white truncate">${item.name[lang] || item.name.en}</span></div><button class="${btnClass}">${label}</button>`;
        card.querySelector('button').onclick = () => buyOrEquip(activeShopTab, item.id);
        container.appendChild(card);
    });
}

function openShopModal() {
    releaseAllPointers();
    document.getElementById('shop-modal').classList.remove('hidden');
    switchShopTab(activeShopTab);
}

function closeShopModal() {
    document.getElementById('shop-modal').classList.add('hidden');
}

function claimDailyReward() {
    syncDailyAndStreak();
    if (!dailyChallenge || dailyChallenge.claimed || dailyChallenge.progress < dailyChallenge.target) return;
    dailyChallenge.claimed = true;
    coins += Number(dailyChallenge.reward) || 45;
    playSound('powerup');
    saveGameData();
    renderDailyAndStats();
}

function claimWeeklyReward() {
    syncWeeklyQuest();
    if (!weeklyQuest || weeklyQuest.claimed || weeklyQuest.progress < weeklyQuest.target) return;
    weeklyQuest.claimed = true;
    coins += Number(weeklyQuest.reward) || 95;
    playSound('powerup');
    saveGameData();
    renderDailyAndStats();
}

function claimAchievement(key) {
    syncAchievementProgress();
    const ach = achievements[key];
    if (!ach || ach.claimed || ach.progress < ach.target) return;
    ach.claimed = true;
    coins += Number(ach.reward) || 25;
    playSound('powerup');
    saveGameData();
    renderDailyAndStats();
}

function renderDailyAndStats() {
    syncDailyAndStreak();
    syncSeriesQuestProgress();
    const t = translations[lang];
    const cyc = getCycleInfo();
    const passInfo = getSeasonTierInfo();
    const passEl = document.getElementById('season-pass-box');
    if (passEl) {
        const tierBtns = Array.from({ length: passInfo.maxTier }, (_, idx) => {
            const tierNum = idx + 1;
            const isUnlocked = tierNum <= passInfo.unlockedTier;
            const isClaimed = seasonPass.claimedTiers.includes(tierNum);
            const rew = tierNum * 25 + 25;
            if (isClaimed) {
                return `<span class="px-2 py-1 rounded-lg text-[11px] font-bold bg-emerald-950/70 text-emerald-300 border border-emerald-500/30">T${tierNum} ✓</span>`;
            }
            if (isUnlocked) {
                return `<button onclick="claimSeasonTier(${tierNum})" class="px-2 py-1 rounded-lg text-[11px] font-black bg-amber-500 hover:bg-amber-400 text-slate-950 cursor-pointer">T${tierNum} +${rew}🪙</button>`;
            }
            return `<span class="px-2 py-1 rounded-lg text-[11px] font-bold bg-slate-800 text-slate-500 border border-slate-700/60">T${tierNum}</span>`;
        }).join('');
        const pct = Math.min(100, Math.round((passInfo.currentTierXp / passInfo.xpPerTier) * 100));
        passEl.innerHTML = `<div class="flex items-center justify-between gap-2 mb-1.5"><span class="text-xs font-black text-amber-300">${t.seasonPassTitle.replace('{xp}', String(passInfo.totalXp))}</span><span class="text-[11px] font-bold text-slate-300">Tier ${passInfo.unlockedTier}/${passInfo.maxTier}</span></div><div class="w-full h-2 rounded-full bg-slate-800 overflow-hidden mb-2"><div class="h-full bg-gradient-to-r from-amber-400 to-emerald-400" style="width:${pct}%"></div></div><div class="flex flex-wrap gap-1.5">${tierBtns}</div>`;
    }

    const cycEl = document.getElementById('cycle-rotation-box');
    if (cycEl) {
        cycEl.innerHTML =
