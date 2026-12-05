import {
  FRUIT, COLORS, canTapAway, clone, createFruitLevel, createScrewLevel,
  createSortLevel, createTapLevel, dropFruit, getDailyKey, parseChallenge,
  pourColor, removeScrew, removeTapBlock
} from './game-logic.js';
import { canShowRewardedAd, isMonetagConfigured, showMonetagRewarded } from './ads.js';

const APP_KEY = 'brain-zap-save-v1';
const MODES = {
  screw: { name: 'Screw Drop', short: 'Screw Drop', icon: '✳', line: 'Free the boards. Keep the tray clear.', tint: 'coral' },
  tap: { name: 'Tap Away', short: 'Tap Away', icon: '▣', line: 'Find a clear path for every block.', tint: 'blue' },
  sort: { name: 'Color Sort', short: 'Color Sort', icon: '◉', line: 'One color in each tube.', tint: 'coral' },
  fruit: { name: 'Fruit Merge', short: 'Fruit Merge', icon: '🍊', line: 'Drop fruit. Join matching pairs.', tint: 'mint' }
};
const SKINS = [
  { id: 'original', name: 'Picnic', cost: 0, color: '#ef765d', second: '#536fde' },
  { id: 'citrus', name: 'Citrus', cost: 45, color: '#f0c650', second: '#8ac8ac' },
  { id: 'berry', name: 'Berry bowl', cost: 90, color: '#c66b93', second: '#536fde' },
  { id: 'blueberry', name: 'Blueberry', cost: 130, color: '#536fde', second: '#d5e2fb' }
];
const root = document.querySelector('#app');
const tg = window.Telegram?.WebApp;
const isTelegramMiniApp = Boolean(tg?.initData || tg?.initDataUnsafe?.user);
try { tg?.ready?.(); tg?.expand?.(); } catch {}

const telegramUser = tg?.initDataUnsafe?.user || null;
const displayName = telegramUser?.first_name || telegramUser?.username || 'Player';
const safeName = escapeHtml(displayName.slice(0, 28));
let save = loadSave();
let activeGame = null;
let undoSnapshot = null;
let sortHistory = [];
let lastNote = '';
let toastTimer = 0;
let currentToast = '';
let adBusy = false;
let gameSession = 0;
let challenge = parseChallenge(new URLSearchParams(location.search).get('challenge'));
let challengeMode = new URLSearchParams(location.search).get('challengeMode') || 'screw';
if (!MODES[challengeMode]) challengeMode = 'screw';

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
}

function blankSave() {
  const today = getDailyKey();
  return {
    coins: 75, xp: 0,
    levels: { screw: 1, tap: 1, sort: 1, fruit: 1 },
    stats: { played: 0, wins: 0, bestFruit: 0, mergesToday: 0 },
    daily: { key: today, plays: 0, wins: 0, claims: [] },
    giftKey: '', spinKey: '', unlockedSkins: ['original'], skin: 'original',
    sound: false, reduceMotion: false, lastMode: 'screw'
  };
}

function loadSave() {
  const base = blankSave();
  try {
    const raw = JSON.parse(localStorage.getItem(APP_KEY) || 'null');
    if (!raw || typeof raw !== 'object') return base;
    const levels = Object.fromEntries(Object.keys(MODES).map((mode) => [mode, safeInteger(raw.levels?.[mode], 1, 500)]));
    const today = getDailyKey();
    const rawDaily = raw.daily?.key === today ? raw.daily : base.daily;
    const unlocked = Array.isArray(raw.unlockedSkins) ? raw.unlockedSkins.filter((id) => SKINS.some((skin) => skin.id === id)) : ['original'];
    if (!unlocked.includes('original')) unlocked.unshift('original');
    return {
      ...base,
      coins: safeInteger(raw.coins, 0, 1_000_000), xp: safeInteger(raw.xp, 0, 100_000_000),
      levels,
      stats: {
        played: safeInteger(raw.stats?.played, 0, 1_000_000),
        wins: safeInteger(raw.stats?.wins, 0, 1_000_000),
        bestFruit: safeInteger(raw.stats?.bestFruit, 0, 1_000_000),
        mergesToday: rawDaily.mergesToday ? safeInteger(rawDaily.mergesToday, 0, 1000) : 0
      },
      daily: {
        key: today,
        plays: safeInteger(rawDaily.plays, 0, 100_000),
        wins: safeInteger(rawDaily.wins, 0, 100_000),
        claims: Array.isArray(rawDaily.claims) ? rawDaily.claims.filter((id) => ['play', 'win', 'merge'].includes(id)) : [],
        mergesToday: safeInteger(rawDaily.mergesToday, 0, 1000)
      },
      giftKey: typeof raw.giftKey === 'string' ? raw.giftKey : '',
      spinKey: typeof raw.spinKey === 'string' ? raw.spinKey : '',
      unlockedSkins: unlocked,
      skin: unlocked.includes(raw.skin) ? raw.skin : 'original',
      sound: raw.sound === true, reduceMotion: raw.reduceMotion === true,
      lastMode: MODES[raw.lastMode] ? raw.lastMode : 'screw'
    };
  } catch { return base; }
}

function safeInteger(value, min, max) {
  const number = Number(value);
  return Number.isFinite(number) ? Math.max(min, Math.min(max, Math.floor(number))) : min;
}

function ensureDaily() {
  if (save.daily.key !== getDailyKey()) save.daily = { key: getDailyKey(), plays: 0, wins: 0, claims: [], mergesToday: 0 };
  save.stats.mergesToday = save.daily.mergesToday;
}

function persist() {
  ensureDaily();
  try { localStorage.setItem(APP_KEY, JSON.stringify(save)); } catch { showToast('Progress could not be saved on this device.'); }
}

function route() {
  const params = new URLSearchParams(location.search);
  const game = params.get('game');
  if (MODES[game]) return { type: 'game', game };
  const view = params.get('view') || 'home';
  return { type: ['map', 'missions', 'duel', 'shop', 'settings'].includes(view) ? view : 'home' };
}

function writeRoute(params) {
  const url = new URL(location.href);
  url.search = '';
  for (const [key, value] of Object.entries(params)) if (value !== '' && value != null) url.searchParams.set(key, String(value));
  history.pushState({}, '', url);
  challenge = parseChallenge(url.searchParams.get('challenge'));
  challengeMode = MODES[url.searchParams.get('challengeMode')] ? url.searchParams.get('challengeMode') : 'screw';
}

function navigate(view = 'home') {
  gameSession += 1;
  activeGame = null;
  undoSnapshot = null;
  sortHistory = [];
  writeRoute(view === 'home' ? {} : { view });
  render();
}

function makeGame(mode, level = save.levels[mode]) {
  if (mode === 'screw') return createScrewLevel(level);
  if (mode === 'tap') return createTapLevel(level);
  if (mode === 'sort') return createSortLevel(level);
  return createFruitLevel(level);
}

function startGame(mode, level = save.levels[mode]) {
  if (!MODES[mode]) return;
  gameSession += 1;
  save.lastMode = mode;
  persist();
  activeGame = makeGame(mode, safeInteger(level, 1, save.levels[mode]));
  undoSnapshot = null;
  sortHistory = [];
  save.stats.played += 1;
  save.daily.plays += 1;
  persist();
  writeRoute({ game: mode, ...(challenge ? { challenge, challengeMode: mode } : {}) });
  render();
}

function setGame(next, note = '') {
  activeGame = next;
  lastNote = note;
  if (next.status === 'won') finishGame(true);
  else if (next.status === 'lost') finishGame(false);
  render();
}

function finishGame(won) {
  if (!activeGame || activeGame.finished) return;
  activeGame.finished = true;
  if (activeGame.kind === 'fruit') save.stats.bestFruit = Math.max(save.stats.bestFruit, activeGame.score);
  if (won) {
    save.coins += 30;
    save.xp += 40;
    save.stats.wins += 1;
    save.daily.wins += 1;
    save.levels[activeGame.kind] = Math.max(save.levels[activeGame.kind], activeGame.level + 1);
  }
  persist();
}

function showToast(message) {
  currentToast = message;
  renderToast();
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { currentToast = ''; renderToast(); }, 2600);
}

function renderToast() {
  const existing = document.querySelector('.toast');
  if (existing) existing.remove();
  if (!currentToast) return;
  const toast = document.createElement('div');
  toast.className = 'toast';
  toast.setAttribute('role', 'status');
  toast.textContent = currentToast;
  document.body.append(toast);
}

function avatarMarkup() {
  const initials = escapeHtml(String(displayName).trim().slice(0, 1).toUpperCase() || 'P');
  const photo = telegramUser?.photo_url;
  try {
    const url = new URL(photo || '');
    if (url.protocol === 'https:' && url.hostname === 't.me' && url.pathname.startsWith('/i/userpic/')) {
      return `<span class="avatar"><img src="${escapeHtml(url.href)}" alt="" referrerpolicy="no-referrer" onerror="this.remove()"></span>`;
    }
  } catch {}
  return `<span class="avatar" aria-label="${initials}">${initials}</span>`;
}

function shellHeader(game = null) {
  if (game) return `<header class="topbar game-topbar">
    <button class="secondary-button" type="button" data-action="exit-game">Home</button>
    <div class="game-heading"><h1>${escapeHtml(MODES[game.kind].name)}</h1><p>Level ${game.level} · ${game.moves} ${game.moves === 1 ? 'move' : 'moves'}</p></div>
    <div class="game-score"><small>SCORE</small>${game.score}</div>
  </header>`;
  const level = 1 + Math.floor(save.xp / 100);
  const xp = save.xp % 100;
  return `<header class="topbar">
    <a class="brand-link" href="./" data-action="home" aria-label="Brain Zap home"><span class="brand-mark">BZ</span><span class="brand-name">brain zap<span class="brand-sub">puzzle club</span></span></a>
    <div class="player-tools">${avatarMarkup()}<span class="level-chip" title="${xp} of 100 XP">LV ${level}</span><span class="coin-chip" aria-label="${save.coins} coins">◉ ${save.coins}</span></div>
  </header>`;
}

function bottomNav(active) {
  const items = [
    ['home', '⌂', 'Play'], ['map', '⌁', 'Map'], ['missions', '✳', 'Missions'], ['shop', '◉', 'Shop']
  ];
  return `<nav class="bottom-nav" aria-label="Main navigation">${items.map(([view, icon, label]) => `<button class="nav-button" type="button" data-view="${view}" ${active === view ? 'aria-current="page"' : ''}><span aria-hidden="true">${icon}</span><small>${label}</small></button>`).join('')}</nav>`;
}

function homeContent() {
  const giftAvailable = save.giftKey !== getDailyKey();
  const streak = 1 + (save.xp > 0 ? Math.floor(save.xp / 120) % 7 : 0);
  const lastMode = MODES[save.lastMode] ? save.lastMode : 'screw';
  return `<section class="home-welcome"><div><p>${timeGreeting()}, ${safeName}</p><h1>One more<br><span>little win.</span></h1></div><div class="streak-stamp" aria-label="Day ${streak} playing"><span>✳</span><small>DAY ${streak}</small></div></section>
  <section class="feature-board" aria-labelledby="resume-title">
    <div class="feature-copy"><span class="eyebrow">PICK UP WHERE YOU LEFT OFF</span><h2 id="resume-title">${escapeHtml(MODES[lastMode].short)}</h2><p>Level ${save.levels[lastMode]} · ready when you are</p><button class="primary-button" type="button" data-start="${lastMode}">Keep playing</button></div>
    <div class="board-art" aria-hidden="true"><div class="wood-plank"><i class="screw-head"></i><i class="screw-head"></i><i class="screw-head"></i></div><div class="wood-plank"><i class="screw-head"></i><i class="screw-head"></i></div><div class="wood-plank"><i class="screw-head"></i><i class="screw-head"></i><i class="screw-head"></i></div><span class="spark">✳</span></div>
  </section>
  <div class="section-heading"><h2>Choose a puzzle</h2><button class="text-link" type="button" data-view="map">See the map</button></div>
  <section class="mode-list" aria-label="Puzzle modes">${modeButton('tap', 'Clear the path', '▣')}${modeButton('sort', 'Make every tube match', '◉')}${modeButton('fruit', 'Join the juicy pairs', '🍊')}
  </section>
  <section class="daily-card"><span class="daily-symbol" aria-hidden="true">🎁</span><div class="daily-copy"><strong>Daily gift</strong><p>${giftAvailable ? 'A little boost for today’s puzzles.' : 'You picked up today’s gift.'}</p></div><button class="secondary-button" type="button" data-action="gift" ${giftAvailable ? '' : 'disabled'}>${giftAvailable ? 'Claim 20' : 'Claimed'}</button></section>
  <section class="daily-card"><span class="daily-symbol" aria-hidden="true">🎡</span><div class="daily-copy"><strong>Daily spin</strong><p>${save.spinKey === getDailyKey() ? 'One spin saved for tomorrow.' : 'Spin once for a free coin prize.'}</p></div><button class="secondary-button" type="button" data-action="spin" ${save.spinKey === getDailyKey() ? 'disabled' : ''}>${save.spinKey === getDailyKey() ? 'Done' : 'Spin'}</button></section>
  ${isTelegramMiniApp ? `<section class="reward-card"><span class="reward-symbol" aria-hidden="true">▶</span><div class="daily-copy"><strong>${isMonetagConfigured() ? 'Optional ad reward' : 'Ads setup needed'}</strong><p>${isMonetagConfigured() ? 'Watch a rewarded ad for 20 coins. No reward for a skip.' : 'Add Brain Zap’s own Monetag zone to enable rewarded ads.'}</p></div><button class="secondary-button" type="button" data-action="reward-coins" ${adBusy || !isMonetagConfigured() ? 'disabled' : ''}>${adBusy ? 'Loading…' : isMonetagConfigured() ? 'Watch ad' : 'Unavailable'}</button></section>` : ''}
  <p class="fine-print">Free to play. Progress is saved on this device${tg ? ' and stays yours in this Telegram session' : ''}.</p>`;
}

function modeButton(mode, copy, glyph) {
  return `<button class="mode-button" type="button" data-start="${mode}" aria-label="Play ${escapeHtml(MODES[mode].name)}. ${escapeHtml(copy)}"><span class="mode-glyph" aria-hidden="true">${glyph}</span><span class="mode-copy"><strong>${escapeHtml(MODES[mode].name)}</strong><small>${escapeHtml(copy)}</small></span><span class="mode-play">Play</span></button>`;
}

function gamePage(mode) {
  if (!activeGame || activeGame.kind !== mode) activeGame = makeGame(mode);
  const game = activeGame;
  const challengeNote = challenge ? `<p class="challenge-note">Friend score to beat: ${challenge} points. ${game.score >= challenge ? 'You are ahead!' : ''}</p>` : '';
  const over = game.status !== 'playing';
  let board = '';
  let instruction = '';
  let actions = '';
  if (mode === 'screw') {
    instruction = 'Free the top plank first. Match three screws to clear them.';
    board = screwBoard(game);
    actions = `<button class="secondary-button" type="button" data-action="undo-screw" ${!game.undoAvailable || !undoSnapshot || over ? 'disabled' : ''}>Undo one move</button><button class="secondary-button" type="button" data-action="reward-slot" ${!isTelegramMiniApp || !isMonetagConfigured() || adBusy || over || game.tray.length < 5 || game.trayBoostUsed ? 'disabled' : ''}>${game.trayBoostUsed ? 'Extra space used' : isMonetagConfigured() ? 'Watch ad · +3 slots' : 'Ad zone unavailable'}</button>`;
  } else if (mode === 'tap') {
    instruction = 'Tap a block only when its arrow has a clear path out.';
    board = tapBoard(game);
    actions = `<button class="secondary-button" type="button" data-action="tap-hint" ${over ? 'disabled' : ''}>Show a clear path</button>`;
  } else if (mode === 'sort') {
    instruction = 'Move a matching top color into an empty tube or onto the same color.';
    board = sortBoard(game);
    actions = `<button class="secondary-button" type="button" data-action="undo-sort" ${!sortHistory.length || over ? 'disabled' : ''}>Undo move</button>`;
  } else {
    instruction = `Drop matching fruit together. Reach ${FRUIT[Math.min(2 + Math.floor((game.level - 1) / 2), FRUIT.length - 1)].emoji} to clear this level.`;
    board = fruitBoard(game);
    actions = `<span class="next-fruit">Next ${FRUIT[game.nextFruit].emoji} · then ${FRUIT[game.followingFruit].emoji}</span>`;
  }
  if (over) {
    board = `<div class="game-over"><span class="daily-symbol">${game.status === 'won' ? '✳' : '↻'}</span><h2>${game.status === 'won' ? 'Puzzle solved!' : 'Room for one more try.'}</h2><p>${game.status === 'won' ? 'You earned 30 coins and 40 XP.' : 'Your progress is safe. Restart this level and try a new move.'}${challenge && game.score >= challenge ? ' Your friend’s score is beat.' : ''}</p><button class="primary-button" type="button" data-action="next-level">${game.status === 'won' ? 'Next level' : 'Try again'}</button><button class="secondary-button" type="button" data-action="share-score">Challenge a friend</button></div>`;
    actions = '';
  }
  return `${shellHeader(game)}${challengeNote}<p class="game-instructions">${instruction}</p><section class="game-board" aria-label="${escapeHtml(MODES[mode].name)} puzzle">${board}</section><div class="game-actions">${actions}</div><p class="game-note" aria-live="polite">${escapeHtml(lastNote)}</p>${mode === 'screw' ? `<p id="reward-off-note" class="fine-print">${isMonetagConfigured() ? 'An optional rewarded ad adds three toolbox spaces only after Monetag confirms completion.' : 'Brain Zap’s rewarded ad is inactive until its own Monetag zone is configured.'} Free undo is always available once per level.</p>` : ''}`;
}

function screwBoard(game) {
  const trayCapacity = game.trayCapacity || 7;
  const rows = game.rows.map((row, index) => {
    const isActive = index === game.rowIndex;
    const isCleared = index < game.rowIndex;
    return `<div class="plank-row ${isCleared ? 'is-cleared' : ''} ${!isActive && !isCleared ? 'is-hidden' : ''}" aria-label="${isActive ? 'Current plank' : isCleared ? 'Cleared plank' : 'Covered plank'}">${row.screws.map((screw) => isActive
      ? `<button class="screw-button" type="button" data-screw="${screw.id}" aria-label="Remove ${screw.color} screw"><span class="screw-head-large color-${screw.color}"></span></button>`
      : `<button class="screw-button" type="button" disabled aria-label="Covered screw. Clear the plank above first"><span class="screw-head-large color-${screw.color}"></span></button>`).join('')}</div>`;
  }).join('');
  return `<div class="screw-level-board">${rows}</div><p class="tray-label">TOOLBOX · ${game.tray.length} / ${trayCapacity}</p><div class="screw-tray" aria-label="Toolbox has ${game.tray.length} of ${trayCapacity} screws">${game.tray.map((color) => `<i class="tray-screw color-${color}" aria-label="${color}"></i>`).join('')}${Array.from({ length: Math.max(0, trayCapacity - game.tray.length) }, () => '<i class="tray-empty" aria-hidden="true"></i>').join('')}</div>`;
}

function tapBoard(game) {
  const cells = Array.from({ length: game.size * game.size }, () => '');
  game.blocks.forEach((block) => { cells[block.y * game.size + block.x] = block; });
  const arrows = { left: '←', right: '→', up: '↑', down: '↓' };
  return `<div class="tap-grid" role="grid" aria-label="Tap Away block board">${cells.map((block, index) => {
    if (!block) return '<span class="tap-cell" role="gridcell"></span>';
    const canMove = canTapAway(block, game.blocks, game.size);
    return `<span class="tap-cell" role="gridcell"><button class="cell-button" type="button" data-block="${block.id}" data-color="${index % 4}" ${canMove ? '' : 'disabled'} aria-label="${canMove ? 'Clear block' : 'Blocked block'} moving ${block.dir}">${arrows[block.dir]}</button></span>`;
  }).join('')}</div>`;
}

function sortBoard(game) {
  return `<div class="sort-tubes" aria-label="Color tubes">${game.tubes.map((tube, index) => `<button class="tube-button" type="button" data-tube="${index}" aria-label="Tube ${index + 1}, ${tube.length} balls" aria-pressed="${game.selected === index}">${tube.map((color) => `<span class="sort-ball color-${color}" aria-label="${color}"></span>`).join('')}</button>`).join('')}</div>`;
}

function fruitBoard(game) {
  const target = 2 + Math.floor((game.level - 1) / 2);
  return `<div class="fruit-scoreline"><span>BEST ${save.stats.bestFruit}</span><span>MERGE SCORE ${game.score}</span></div><div class="fruit-field" aria-label="Fruit board">${game.columns.map((column, lane) => `<div class="fruit-column" aria-label="Lane ${lane + 1}">${column.map((fruit) => `<span class="fruit-piece" aria-label="${FRUIT[fruit].name}">${FRUIT[fruit].emoji}</span>`).join('')}</div>`).join('')}</div><div class="fruit-controls" aria-label="Choose fruit lane">${game.columns.map((_, lane) => `<button class="fruit-lane" type="button" data-lane="${lane}" ${game.columns[lane].length >= game.capacity || game.status !== 'playing' ? 'disabled' : ''} aria-label="Drop fruit in lane ${lane + 1}">${lane + 1}</button>`).join('')}</div><span class="target-fruit" data-target="${target}" hidden></span>`;
}

function mapPage() {
  return `${shellHeader()}<h1 class="screen-title">The puzzle trail</h1><p class="screen-intro">Each solved board opens the next level.</p><section class="map-list">${Object.entries(MODES).map(([mode, config]) => {
    const unlocked = save.levels[mode];
    const tiles = Array.from({ length: Math.max(4, Math.min(unlocked + 2, 8)) }, (_, index) => index + 1);
    return `<article class="chapter"><div class="chapter-copy"><strong>${config.icon} ${escapeHtml(config.name)}</strong><small>Level ${unlocked} is ready</small><div class="level-strip">${tiles.map((level) => `<button class="level-dot ${level === unlocked ? 'is-current' : ''}" type="button" data-start="${mode}" data-level="${level}" ${level > unlocked ? 'disabled title="Solve the previous level to unlock this one"' : ''}>${level > unlocked ? '·' : level < unlocked ? '✓' : level}</button>`).join('')}</div></div></article>`;
  }).join('')}</section><p class="fine-print">Your level trail is saved on this device.</p>`;
}

function missionTasks() {
  return [
    { id: 'play', icon: '🎮', name: 'Play two puzzles', progress: Math.min(save.daily.plays, 2), goal: 2, reward: 15 },
    { id: 'win', icon: '✳', name: 'Solve one level', progress: Math.min(save.daily.wins, 1), goal: 1, reward: 25 },
    { id: 'merge', icon: '🍒', name: 'Merge five fruit', progress: Math.min(save.daily.mergesToday, 5), goal: 5, reward: 20 }
  ];
}

function missionsPage() {
  const tasks = missionTasks();
  return `${shellHeader()}<h1 class="screen-title">Little goals</h1><p class="screen-intro">Three small ways to earn coins today.</p><section class="mission-list">${tasks.map((task) => {
    const done = task.progress >= task.goal;
    const claimed = save.daily.claims.includes(task.id);
    return `<article class="mission-row"><span class="mission-icon" aria-hidden="true">${task.icon}</span><div class="mission-copy"><strong>${task.name}</strong><small>${task.progress} / ${task.goal} · ${task.reward} coins</small><div class="mission-meter" aria-label="${task.progress} of ${task.goal}"><span style="width:${Math.round(task.progress / task.goal * 100)}%"></span></div></div><button class="secondary-button" type="button" data-claim="${task.id}" ${!done || claimed ? 'disabled' : ''}>${claimed ? 'Done' : done ? 'Claim' : 'Earn'}</button></article>`;
  }).join('')}</section><section class="duel-box"><h2>Score duel</h2><p>Set a score and send a friend a puzzle to beat.</p><button class="secondary-button" type="button" data-view="duel">Make a challenge</button></section>`;
}

function duelPage() {
  const selected = MODES[challengeMode] ? challengeMode : save.lastMode;
  return `${shellHeader()}<h1 class="screen-title">Your next face-off</h1><p class="screen-intro">Make a score link. Your friend plays on their own time.</p>${challenge ? `<p class="challenge-note">Current challenge: beat ${challenge} points in ${escapeHtml(MODES[selected].name)}.</p>` : ''}<section class="duel-box"><h2>Set the score</h2><p>Choose a puzzle and the score to beat.</p><div class="duel-form"><label class="sr-only" for="duel-score">Score to beat</label><input id="duel-score" inputmode="numeric" type="number" min="20" max="100000" step="10" value="240"><label class="sr-only" for="duel-mode">Puzzle mode</label><select id="duel-mode" class="secondary-button">${Object.entries(MODES).map(([mode, config]) => `<option value="${mode}" ${selected === mode ? 'selected' : ''}>${escapeHtml(config.name)}</option>`).join('')}</select></div><div class="modal-actions"><button class="primary-button" type="button" data-action="share-challenge">Create invite</button><button class="secondary-button" type="button" data-action="copy-challenge">Copy link</button></div><p class="fine-print">The link carries your score and puzzle choice. Nothing is sent until you share it.</p></section>`;
}

function shopPage() {
  return `${shellHeader()}<h1 class="screen-title">The little shop</h1><p class="screen-intro">Spend earned coins on board colors. Puzzles stay free.</p><section class="shop-list">${SKINS.map((skin) => {
    const owned = save.unlockedSkins.includes(skin.id);
    const current = save.skin === skin.id;
    return `<button class="skin-button" type="button" data-skin="${skin.id}" ${current ? 'aria-pressed="true"' : ''} ${!owned && save.coins < skin.cost ? 'disabled title="Earn more coins by solving puzzles"' : ''}><span class="skin-swatch" style="background:${skin.color};box-shadow:inset -8px -5px 0 ${skin.second}"></span><span class="skin-copy"><strong>${escapeHtml(skin.name)}</strong><small>${current ? 'In use' : owned ? 'Unlocked' : `${skin.cost} earned coins`}</small></span><span>${current ? '✓' : owned ? 'Use' : `◉ ${skin.cost}`}</span></button>`;
  }).join('')}</section><p class="shop-notice">Paid coin packs and ad rewards are not active. Earn coins by solving levels and missions.</p>`;
}

function settingsPage() {
  return `${shellHeader()}<h1 class="screen-title">Settings</h1><p class="screen-intro">Make the puzzle table yours.</p><section class="settings-list"><div class="setting-row"><div><strong>Sound</strong><small>Quiet confirmation when you collect a reward.</small></div><button class="toggle" type="button" role="switch" aria-checked="${save.sound}" data-action="toggle-sound" aria-label="Sound"></button></div><div class="setting-row"><div><strong>Reduce motion</strong><small>Skip settling movement and transitions.</small></div><button class="toggle" type="button" role="switch" aria-checked="${save.reduceMotion}" data-action="toggle-motion" aria-label="Reduce motion"></button></div></section><p class="fine-print">${tg ? `Playing as ${escapeHtml(telegramUser?.username ? '@' + telegramUser.username : displayName)} in Telegram.` : 'Open this page from a Telegram bot to use your Telegram photo and name.'} Game progress is stored in this browser.</p><button class="secondary-button" type="button" data-action="reset-save">Reset local progress</button>`;
}

function timeGreeting() {
  const hour = new Date().getHours();
  return hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
}

function render() {
  ensureDaily();
  const current = route();
  document.body.classList.toggle('reduce-motion', save.reduceMotion);
  let content;
  if (current.type === 'game') content = gamePage(current.game);
  else if (current.type === 'map') content = mapPage();
  else if (current.type === 'missions') content = missionsPage();
  else if (current.type === 'duel') content = duelPage();
  else if (current.type === 'shop') content = shopPage();
  else if (current.type === 'settings') content = settingsPage();
  else content = `${shellHeader()}${homeContent()}`;
  root.innerHTML = `<div class="app-shell ${current.type === 'game' ? 'is-game' : ''}"><main id="main-content">${content}</main>${current.type === 'game' ? '' : bottomNav(current.type === 'home' ? 'home' : current.type)}</div>`;
  bindTelegramBack(current.type);
}

function bindTelegramBack(type) {
  try {
    if (!tg?.BackButton) return;
    if (type === 'game') {
      tg.BackButton.show();
      tg.BackButton.offClick?.(exitGame);
      tg.BackButton.onClick(exitGame);
    } else tg.BackButton.hide();
  } catch {}
}

function exitGame() { navigate('home'); }

function playFeedback() {
  if (!save.sound || save.reduceMotion || !window.AudioContext) return;
  try {
    const context = playFeedback.context || (playFeedback.context = new AudioContext());
    if (context.state === 'suspended') context.resume();
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = 'sine'; osc.frequency.value = 620;
    gain.gain.setValueAtTime(.12, context.currentTime);
    gain.gain.exponentialRampToValueAtTime(.001, context.currentTime + .12);
    osc.connect(gain); gain.connect(context.destination);
    osc.start(); osc.stop(context.currentTime + .12);
    osc.onended = () => { osc.disconnect(); gain.disconnect(); };
  } catch {}
}

function claimGift() {
  if (save.giftKey === getDailyKey()) return;
  save.giftKey = getDailyKey(); save.coins += 20; persist(); playFeedback(); render(); showToast('20 coins added to your pouch.');
}

function spinDaily() {
  if (save.spinKey === getDailyKey()) return;
  const reward = [10, 15, 20, 25, 35][Math.floor(Math.random() * 5)];
  save.spinKey = getDailyKey(); save.coins += reward; persist(); playFeedback(); render(); showToast(`The wheel landed on ${reward} coins.`);
}

function claimMission(id) {
  const task = missionTasks().find((item) => item.id === id);
  if (!task || task.progress < task.goal || save.daily.claims.includes(id)) return;
  save.daily.claims.push(id); save.coins += task.reward; persist(); playFeedback(); render(); showToast(`${task.reward} coins added.`);
}

function doScrew(screwId) {
  if (!activeGame || activeGame.kind !== 'screw') return;
  if (!undoSnapshot && activeGame.undoAvailable) undoSnapshot = clone(activeGame);
  const result = removeScrew(activeGame, screwId);
  if (!result.removed) return;
  activeGame = result.game;
  if (result.matched) { save.daily.mergesToday += 1; save.stats.mergesToday = save.daily.mergesToday; persist(); }
  lastNote = result.matched ? 'Three matched screws cleared from the toolbox.' : '';
  setGame(activeGame, lastNote);
}

function undoScrew() {
  if (!activeGame || !undoSnapshot || !activeGame.undoAvailable) return;
  activeGame = clone(undoSnapshot); activeGame.undoAvailable = false; undoSnapshot = null;
  setGame(activeGame, 'One free undo used.');
}

function doTap(blockId) {
  if (!activeGame || activeGame.kind !== 'tap') return;
  const result = removeTapBlock(activeGame, blockId);
  if (!result.removed) { showToast('That block is still covered. Clear its path first.'); return; }
  lastNote = 'Clear path. Nice move.';
  setGame(result.game, lastNote);
}

function tapHint() {
  const block = activeGame?.blocks.find((item) => canTapAway(item, activeGame.blocks, activeGame.size));
  if (block) { lastNote = `A clear path: block in row ${block.y + 1}, column ${block.x + 1}.`; render(); }
  else showToast('No clear path yet. Try another side of the board.');
}

function pickTube(index) {
  if (!activeGame || activeGame.kind !== 'sort') return;
  if (activeGame.selected == null) {
    if (!activeGame.tubes[index].length) { showToast('Choose a tube with a ball on top first.'); return; }
    activeGame.selected = index; render(); return;
  }
  if (activeGame.selected === index) { activeGame.selected = null; render(); return; }
  const before = clone(activeGame);
  const result = pourColor(activeGame, activeGame.selected, index);
  if (!result.moved) {
    if (activeGame.tubes[index].length) { activeGame.selected = index; render(); }
    else showToast('That ball needs an empty tube or a matching color.');
    return;
  }
  sortHistory.push(before); if (sortHistory.length > 10) sortHistory.shift();
  lastNote = 'Colors moved.';
  setGame(result.game, lastNote);
}

function undoSort() {
  if (!sortHistory.length || !activeGame) return;
  activeGame = sortHistory.pop(); lastNote = 'Last color move undone.'; setGame(activeGame, lastNote);
}

function dropInLane(lane) {
  if (!activeGame || activeGame.kind !== 'fruit') return;
  const result = dropFruit(activeGame, lane);
  if (!result.dropped) { showToast('That lane is full. Choose another.'); return; }
  if (result.merged) {
    save.daily.mergesToday += 1;
    save.stats.mergesToday = save.daily.mergesToday;
    lastNote = `Fruit merged for ${result.gained} points.`;
  } else lastNote = 'Fruit dropped.';
  const target = Math.min(2 + Math.floor((activeGame.level - 1) / 2), FRUIT.length - 1);
  const reachedTarget = result.game.columns.some((column) => column.includes(target));
  if (reachedTarget) result.game.status = 'won';
  setGame(result.game, lastNote);
}

function nextLevel() {
  const game = activeGame;
  if (!game) return;
  const level = game.status === 'won' ? Math.max(game.level + 1, save.levels[game.kind]) : game.level;
  startGame(game.kind, level);
}

function shareTargetUrl(score, mode) {
  const target = safeInteger(score, 20, 100_000);
  const url = new URL(location.href);
  url.search = '';
  url.searchParams.set('view', 'duel');
  url.searchParams.set('challenge', target);
  url.searchParams.set('challengeMode', mode);
  return url.href;
}

async function shareChallenge(copyOnly = false, score, mode) {
  const input = document.querySelector('#duel-score');
  const select = document.querySelector('#duel-mode');
  const value = score ?? safeInteger(input?.value, 20, 100_000);
  const selectedMode = mode || (MODES[select?.value] ? select.value : 'screw');
  const url = shareTargetUrl(value, selectedMode);
  const message = `I scored ${value} in ${MODES[selectedMode].name}. Can you beat it?`;
  if (copyOnly) {
    try { await navigator.clipboard.writeText(url); showToast('Challenge link copied.'); }
    catch { showToast('Copy is unavailable here. Use Create invite to share in Telegram.'); }
    return;
  }
  const share = new URL('https://t.me/share/url');
  share.searchParams.set('url', url);
  share.searchParams.set('text', message);
  try {
    if (tg?.openTelegramLink) tg.openTelegramLink(share.href);
    else if (navigator.share) await navigator.share({ title: 'Brain Zap challenge', text: message, url });
    else { await navigator.clipboard.writeText(url); showToast('Challenge link copied.'); }
  } catch { showToast('Invite not sent. You can copy the link instead.'); }
}

function shareScore() {
  if (!activeGame) return;
  void shareChallenge(false, Math.max(activeGame.score, 20), activeGame.kind);
}

function buySkin(id) {
  const skin = SKINS.find((item) => item.id === id);
  if (!skin) return;
  if (save.unlockedSkins.includes(id)) { save.skin = id; persist(); render(); showToast(`${skin.name} is on your board.`); return; }
  if (save.coins < skin.cost) return showToast('Solve a puzzle to earn more coins.');
  save.coins -= skin.cost; save.unlockedSkins.push(id); save.skin = id; persist(); render(); showToast(`${skin.name} unlocked.`);
}

function resetProgress() {
  if (!window.confirm('Reset Brain Zap progress on this device? This cannot be undone.')) return;
  localStorage.removeItem(APP_KEY); save = blankSave(); activeGame = null; render(); showToast('Local progress was reset.');
}

root.addEventListener('click', (event) => {
  if (adBusy) return;
  const target = event.target.closest('button, a');
  if (!target) return;
  if (target.matches('[data-view]')) { event.preventDefault(); navigate(target.dataset.view); return; }
  if (target.matches('[data-action="home"]')) { event.preventDefault(); navigate('home'); return; }
  if (target.matches('[data-start]')) { startGame(target.dataset.start, target.dataset.level || save.levels[target.dataset.start]); return; }
  if (target.matches('[data-screw]')) { doScrew(target.dataset.screw); return; }
  if (target.matches('[data-block]')) { doTap(target.dataset.block); return; }
  if (target.matches('[data-tube]')) { pickTube(Number(target.dataset.tube)); return; }
  if (target.matches('[data-lane]')) { dropInLane(Number(target.dataset.lane)); return; }
  if (target.matches('[data-claim]')) { claimMission(target.dataset.claim); return; }
  if (target.matches('[data-skin]')) { buySkin(target.dataset.skin); return; }
  const action = target.dataset.action;
  if (action === 'exit-game') exitGame();
  else if (action === 'gift') claimGift();
  else if (action === 'spin') spinDaily();
  else if (action === 'undo-screw') undoScrew();
  else if (action === 'tap-hint') tapHint();
  else if (action === 'undo-sort') undoSort();
  else if (action === 'next-level') nextLevel();
  else if (action === 'share-challenge') void shareChallenge();
  else if (action === 'copy-challenge') void shareChallenge(true);
  else if (action === 'share-score') shareScore();
  else if (action === 'toggle-sound') { save.sound = !save.sound; persist(); render(); }
  else if (action === 'toggle-motion') { save.reduceMotion = !save.reduceMotion; persist(); render(); }
  else if (action === 'reset-save') resetProgress();
  else if (action === 'reward-slot') void rewardExtraTray();
  else if (action === 'reward-coins') void rewardCoins();
});

async function runRewardedAd(requestVar, reward, successMessage) {
  if (!isTelegramMiniApp) return showToast('Rewarded ads are available when Brain Zap is opened in Telegram.');
  if (!isMonetagConfigured()) return showToast('Brain Zap ads are not configured yet.');
  if (adBusy) return;
  if (!canShowRewardedAd()) return showToast('Please wait a little before watching another rewarded ad.');
  const session = gameSession;
  adBusy = true;
  render();
  try {
    const result = await showMonetagRewarded({ requestVar });
    if (result.completed && result.reward_event_type === 'valued') {
      if (requestVar === 'brain_zap_extra_tray' && session !== gameSession) {
        showToast('The ad finished after this puzzle changed, so the extra space was not applied.');
      } else {
        reward();
        persist();
        showToast(successMessage);
      }
    } else showToast(result.reason || 'The ad was not completed, so no reward was added.');
  } catch (error) {
    showToast(error?.message || 'Ad service is unavailable right now.');
  } finally {
    adBusy = false;
    render();
  }
}

function rewardCoins() {
  return runRewardedAd('brain_zap_bonus_coins', () => { save.coins += 20; }, '20 bonus coins added.');
}

function rewardExtraTray() {
  if (!activeGame || activeGame.kind !== 'screw' || activeGame.status !== 'playing' || activeGame.tray.length < 5 || activeGame.trayBoostUsed) return;
  return runRewardedAd('brain_zap_extra_tray', () => {
    activeGame.trayCapacity = (activeGame.trayCapacity || 7) + 3;
    activeGame.trayBoostUsed = true;
  }, 'Three extra toolbox spaces added.');
}

window.addEventListener('popstate', () => { gameSession += 1; activeGame = null; render(); });
window.addEventListener('error', (event) => { if (event.message) console.error('Brain Zap runtime error:', event.message); });
render();
