// Main UI controller for White Elephant Chaos TV Edition.

import {
  DEFAULT_RULES,
  createInitialState,
  loadSavedState,
  saveState,
  clearSavedState,
  startGame,
  drawNextPlayer,
  unwrapGift,
  stealGift,
  keepGiftAndEndGame,
  applyChaosTwist,
  editGift,
  addLatecomer,
  undoLastAction,
  addTicker,
  getPlayer,
  getGift,
  getPlayerGift,
  getStealBlockReason,
  getStealableGifts,
  computeAwards,
} from './state.js';

import {
  TAG_OPTIONS,
  QUICK_EMOJIS,
  matchEmoji,
  getLine,
  getIdleTickers,
} from './copy.js';

import {
  pickRandomTwist,
  getTwistText,
} from './chaos.js';

import {
  playSlotTick,
  playWinnerDing,
  playSleighFanfare,
  playRecordScratch,
  playAirhorn,
  playSadTrombone,
  playFreezeChime,
  playChaosSiren,
  playBuzzer,
  speakRoast,
  stopSpeech,
} from './sound.js';

import { burstConfetti } from './confetti.js';

const SAMPLE_SQUAD = ['Alex', 'Maya', 'Jordan', 'Sam', 'Taylor', 'Devon', 'Chloe', 'Marcus'];

let state = createInitialState();
let setupPlayers = [];
let setupRules = { ...DEFAULT_RULES };

// Modal scratch state
let unwrapEmoji = '🎁';
let unwrapEmojiManual = false;
let unwrapTags = new Set();

let editGiftId = null;
let editEmoji = '🎁';
let editTags = new Set();

let activeChaosTwist = null;
let activeChaosPicks = [];
let justStolenGiftId = null;
let bannerTimer = null;

// Slot machine state
let slotRunning = false;
let slotTimer = null;
let pendingChaosAfterSlot = false;

// Shot clock state
let shotClockInterval = null;
let shotClockRemaining = 0;
let shotClockPaused = false;
let shotClockLastKey = '';

// Helpers
const $ = (id) => document.getElementById(id);

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function showView(viewId) {
  ['view-setup', 'view-game', 'view-awards'].forEach((id) => {
    $(id).classList.toggle('hidden', id !== viewId);
  });
}

function openModal(id) {
  $(id).classList.remove('hidden');
}

function closeModal(id) {
  $(id).classList.add('hidden');
}

function showBanner({ kicker, title, sub = '', tone = 'crimson', duration = 3600 }) {
  const el = $('event-banner');
  el.classList.remove('hidden', 'tone-frost', 'tone-gold');
  if (tone === 'frost') el.classList.add('tone-frost');
  if (tone === 'gold') el.classList.add('tone-gold');
  $('event-banner-kicker').textContent = kicker;
  $('event-banner-title').textContent = title;
  $('event-banner-sub').textContent = sub;

  // Retrigger animation cleanly
  el.style.animation = 'none';
  void el.offsetHeight;
  el.style.animation = '';

  clearTimeout(bannerTimer);
  bannerTimer = setTimeout(() => {
    el.classList.add('hidden');
  }, duration);
}

// ================= SHOT CLOCK =================

function stopShotClock() {
  if (shotClockInterval) {
    clearInterval(shotClockInterval);
    shotClockInterval = null;
  }
  $('shot-clock-bar').classList.add('hidden');
}

function syncShotClock(resetIfChanged = false) {
  const secs = state.rules.shotClockSeconds;
  const active = secs > 0 && (state.phase === 'TURN' || state.phase === 'FINAL_STEAL') && state.activePlayerId;
  if (!active) {
    stopShotClock();
    shotClockLastKey = '';
    return;
  }

  const key = `${state.phase}_${state.activePlayerId}_${state.gifts.length}_${state.totalSteals}`;
  if (resetIfChanged || key !== shotClockLastKey) {
    shotClockLastKey = key;
    shotClockRemaining = secs;
    shotClockPaused = false;
  }

  $('shot-clock-bar').classList.remove('hidden');
  $('shot-clock-pause-btn').textContent = shotClockPaused ? 'Resume' : 'Pause';
  renderShotClockDisplay();

  if (!shotClockInterval) {
    shotClockInterval = setInterval(() => {
      if (shotClockPaused) return;
      if (document.querySelector('.modal-backdrop:not(.hidden)')) return;
      shotClockRemaining = Math.max(0, shotClockRemaining - 1);
      renderShotClockDisplay();
      if (shotClockRemaining === 0) {
        playBuzzer(state.rules.sfxEnabled);
        showBanner({
          kicker: 'SHOT CLOCK',
          title: "TIME'S UP! MAKE A DAMN CHOICE!",
          sub: 'Host: call the turn or force an unwrap.',
          tone: 'crimson',
          duration: 3200,
        });
        clearInterval(shotClockInterval);
        shotClockInterval = null;
      }
    }, 1000);
  }
}

function renderShotClockDisplay() {
  const total = state.rules.shotClockSeconds || 1;
  const pct = Math.max(0, Math.min(100, (shotClockRemaining / total) * 100));
  const danger = shotClockRemaining <= 10;
  const fill = $('shot-clock-fill');
  const label = $('shot-clock-label');
  fill.style.width = `${pct}%`;
  fill.classList.toggle('danger', danger);
  label.textContent = `${shotClockRemaining}s`;
  label.classList.toggle('danger', danger);
}

// ================= SETUP SCREEN =================

function renderSetup() {
  const list = $('setup-player-list');
  list.innerHTML = '';
  setupPlayers.forEach((name, idx) => {
    const li = document.createElement('li');
    li.className = 'player-chip';
    const span = document.createElement('span');
    span.textContent = name;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.setAttribute('aria-label', `Remove ${name}`);
    btn.textContent = '×';
    btn.addEventListener('click', () => {
      setupPlayers.splice(idx, 1);
      renderSetup();
    });
    li.append(span, btn);
    list.appendChild(li);
  });

  $('setup-player-count').textContent = String(setupPlayers.length);
  $('setup-player-empty').classList.toggle('hidden', setupPlayers.length > 0);
  $('start-game-btn').disabled = setupPlayers.length < 3;

  // Sync segmented controls
  syncSegmented('rule-max-steals', String(setupRules.maxStealsPerGift));
  syncSegmented('rule-steal-back', String(setupRules.noImmediateStealBack));
  syncSegmented('rule-final-steal', String(setupRules.playerOneFinalSteal));
  syncSegmented('rule-shot-clock', String(setupRules.shotClockSeconds));
  syncSegmented('rule-chaos-mode', String(setupRules.chaosMode));
  syncSegmented('rule-tone', String(setupRules.tone));

  const sfxBtn = $('setup-sfx-toggle');
  sfxBtn.classList.toggle('active', setupRules.sfxEnabled);
  sfxBtn.textContent = setupRules.sfxEnabled ? '🔊 SFX On' : '🔇 SFX Off';

  const ttsBtn = $('setup-tts-toggle');
  ttsBtn.classList.toggle('active', setupRules.ttsEnabled);
  ttsBtn.textContent = setupRules.ttsEnabled ? '🗣️ Voice On' : '🗣️ Voice Off';

  // Resume button if there's an active saved game
  const saved = loadSavedState();
  const canResume = saved && saved.phase !== 'SETUP' && saved.players.length >= 3;
  $('resume-game-btn').classList.toggle('hidden', !canResume);
}

function syncSegmented(groupId, activeValue) {
  const group = $(groupId);
  if (!group) return;
  group.querySelectorAll('button').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.value === activeValue);
  });
}

function bindSegmented(groupId, onChange) {
  const group = $(groupId);
  if (!group) return;
  group.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-value]');
    if (!btn) return;
    onChange(btn.dataset.value);
    renderSetup();
  });
}

function addSetupPlayersFromInput(raw) {
  const errEl = $('setup-error');
  errEl.textContent = '';
  const pieces = raw
    .split(/[\n,;]+/)
    .map((s) => s.trim())
    .filter(Boolean);

  if (pieces.length === 0) return;

  const existingLower = new Set(setupPlayers.map((p) => p.toLowerCase()));
  let skipped = 0;
  for (const name of pieces) {
    const clipped = name.slice(0, 28);
    if (existingLower.has(clipped.toLowerCase())) {
      skipped += 1;
      continue;
    }
    setupPlayers.push(clipped);
    existingLower.add(clipped.toLowerCase());
  }
  if (skipped > 0 && pieces.length === 1) {
    errEl.textContent = `"${pieces[0]}" is already in the squad.`;
  }
  renderSetup();
}

// ================= GAME VIEW RENDERING =================

function renderGame() {
  showView('view-game');

  // Header stats
  $('stat-drawn').textContent = String(state.drawnCount);
  $('stat-total').textContent = String(state.players.length);
  $('stat-gifts').textContent = String(state.gifts.length);
  $('stat-steals').textContent = String(state.totalSteals);

  $('btn-undo').disabled = !state.undoStack || state.undoStack.length === 0;
  const sfxBtn = $('btn-toggle-sfx');
  sfxBtn.textContent = state.rules.sfxEnabled ? '🔊' : '🔇';
  sfxBtn.classList.toggle('active', state.rules.sfxEnabled);
  const ttsBtn = $('btn-toggle-tts');
  ttsBtn.classList.toggle('active', state.rules.ttsEnabled);
  ttsBtn.title = state.rules.ttsEnabled ? 'Voice announcer ON' : 'Voice announcer OFF';

  const chaosBtn = $('btn-trigger-chaos');
  chaosBtn.disabled = !pickRandomTwist(state, getStealableGifts);

  renderTurnStage();
  renderGiftGrid();
  renderQueueStrip();
  renderTicker();
  syncShotClock(false);
}

function renderTurnStage() {
  const stage = $('turn-stage');
  stage.classList.remove('phase-final', 'phase-forced');

  if (state.phase === 'READY_TO_DRAW') {
    const remaining = state.unpickedPlayerIds.length;
    const isFirstTurn = state.drawnCount === 0;
    stage.innerHTML = `
      <div class="stage-info">
        <div class="stage-kicker">${isFirstTurn ? 'ROUND 1 • MYSTERY DRAW' : `MYSTERY DRAW • ${remaining} LEFT`}</div>
        <div class="stage-headline">${isFirstTurn ? "Who's Going First?" : "Who's Next?!"}</div>
        <p class="stage-quip">${escapeHtml(state.lastRoast || 'Spin the slot reel to pick the next victim.')}</p>
      </div>
      <div class="stage-actions">
        <button id="btn-spin-next" type="button" class="btn btn-gold btn-lg">🎰 Spin for Next Victim</button>
      </div>
    `;
    $('btn-spin-next').addEventListener('click', startSlotDraw);
    return;
  }

  const actor = getPlayer(state, state.activePlayerId);
  const actorName = actor ? actor.name : 'Someone';
  const isBoss = actor && actor.id === state.firstPlayerId;

  if (state.phase === 'FINAL_STEAL') {
    stage.classList.add('phase-final');
    const currentGift = getPlayerGift(state, actor?.id);
    const stealTargets = getStealableGifts(state, actor?.id);
    stage.innerHTML = `
      <div class="stage-info">
        <div class="stage-kicker">
          <span>FINAL STEAL</span>
          <span class="boss-tag">👑 #1 FINAL BOSS</span>
        </div>
        <div class="stage-headline">${escapeHtml(actorName)} — One Last Swap!</div>
        <p class="stage-quip">
          Currently holding ${currentGift ? `${escapeHtml(currentGift.emoji)} ${escapeHtml(currentGift.name)}` : 'nothing'}.
          Swap with any unlocked gift (${stealTargets.length} available) or keep yours!
        </p>
      </div>
      <div class="stage-actions">
        <button id="btn-keep-final" type="button" class="btn btn-gold btn-lg">Keep Mine &amp; Finish</button>
      </div>
    `;
    $('btn-keep-final').addEventListener('click', handleKeepFinalGift);
    return;
  }

  // Active TURN phase
  const stealTargets = getStealableGifts(state, actor?.id);
  const forced = state.forcedSteal && stealTargets.length > 0;
  if (forced) stage.classList.add('phase-forced');

  const quip = forced
    ? getLine(state.rules.tone, 'forcedStealQuip', { name: actorName })
    : stealTargets.length > 0
      ? `Pick Unwrap New Gift, or click Steal on any open gift card below.`
      : `No stealable gifts on the table yet — unwrap a fresh one!`;

  stage.innerHTML = `
    <div class="stage-info">
      <div class="stage-kicker">
        <span>${forced ? '⚡ FORCED STEAL' : 'ON THE CLOCK'}</span>
        ${isBoss ? '<span class="boss-tag">👑 #1 FINAL BOSS</span>' : ''}
      </div>
      <div class="stage-headline">${escapeHtml(actorName)}'s Turn</div>
      <p class="stage-quip">${escapeHtml(quip)}</p>
    </div>
    <div class="stage-actions">
      <button id="btn-open-unwrap" type="button" class="btn btn-crimson btn-lg" ${forced ? 'disabled' : ''}>
        🎁 Unwrap New Gift
      </button>
    </div>
  `;
  const unwrapBtn = $('btn-open-unwrap');
  if (unwrapBtn && !forced) {
    unwrapBtn.addEventListener('click', openUnwrapModal);
  }
}

function renderGiftGrid() {
  const grid = $('gift-grid');
  const empty = $('gift-grid-empty');
  grid.innerHTML = '';

  if (state.gifts.length === 0) {
    empty.classList.remove('hidden');
    return;
  }
  empty.classList.add('hidden');

  const maxSteals = state.rules.maxStealsPerGift;
  const actorId = state.activePlayerId;
  const canActOnBoard = state.phase === 'TURN' || state.phase === 'FINAL_STEAL';

  state.gifts.forEach((gift) => {
    const owner = getPlayer(state, gift.ownerId);
    const ownerName = owner ? owner.name : 'Unclaimed';
    const isBossOwner = owner && owner.id === state.firstPlayerId;
    const blockReason = canActOnBoard ? getStealBlockReason(state, gift, actorId) : 'waiting';

    const card = document.createElement('article');
    card.className = 'gift-card';
    if (gift.frozen) card.classList.add('is-frozen');
    else if (gift.shieldTurns > 0) card.classList.add('is-shielded');
    else if (gift.stealCount >= 1) card.classList.add('is-hot');
    if (gift.id === justStolenGiftId) card.classList.add('is-just-stolen');

    const heatText = gift.frozen
      ? '🧊 FROZEN'
      : maxSteals > 0
        ? `🔥 ${gift.stealCount}/${maxSteals}`
        : `🔥 ${gift.stealCount}`;
    const heatClass = gift.frozen ? 'frozen' : gift.stealCount >= 1 ? 'hot' : '';

    const tagsHtml = gift.tags
      .map((tagId) => {
        const found = TAG_OPTIONS.find((t) => t.id === tagId);
        return found ? `<span class="gift-tag">${escapeHtml(found.label)}</span>` : '';
      })
      .join('');

    let footHtml = '';
    if (!canActOnBoard) {
      footHtml = gift.frozen
        ? `<div class="gift-status-bar frost">🧊 Locked Forever</div>`
        : gift.shieldTurns > 0
          ? `<div class="gift-status-bar frost">🛡️ Shielded</div>`
          : `<div class="gift-status-bar">Spin next victim to steal</div>`;
    } else if (blockReason === 'frozen') {
      footHtml = `<div class="gift-status-bar frost">🧊 Frozen — Untouchable</div>`;
    } else if (blockReason === 'shielded') {
      footHtml = `<div class="gift-status-bar frost">🛡️ Shielded This Turn</div>`;
    } else if (blockReason === 'owned') {
      footHtml = `<div class="gift-status-bar">Yours Right Now</div>`;
    } else if (blockReason === 'stealback') {
      footHtml = `<div class="gift-status-bar blocked">🚫 No Immediate Steal-Back</div>`;
    } else {
      const label = state.phase === 'FINAL_STEAL' ? 'Swap This One!' : 'Steal This Gift';
      footHtml = `<button type="button" class="btn btn-crimson gift-steal-btn" data-steal-id="${escapeHtml(gift.id)}">${label}</button>`;
    }

    card.innerHTML = `
      <div class="gift-card-top">
        <div class="gift-emoji">${escapeHtml(gift.emoji)}</div>
        <div class="gift-top-right">
          <span class="steal-heat ${heatClass}">${heatText}</span>
          <button type="button" class="gift-edit-btn" data-edit-id="${escapeHtml(gift.id)}" title="Edit gift or owner" aria-label="Edit ${escapeHtml(gift.name)}">✎</button>
        </div>
      </div>
      <div class="gift-name">${escapeHtml(gift.name)}</div>
      <div class="gift-owner-row">
        <span>Held by</span>
        <span class="gift-owner-name">${isBossOwner ? '👑 ' : ''}${escapeHtml(ownerName)}</span>
      </div>
      ${tagsHtml ? `<div class="gift-tags">${tagsHtml}</div>` : ''}
      <div class="gift-card-foot">${footHtml}</div>
    `;

    const stealBtn = card.querySelector('[data-steal-id]');
    if (stealBtn) {
      stealBtn.addEventListener('click', () => handleSteal(gift.id));
    }
    const editBtn = card.querySelector('[data-edit-id]');
    if (editBtn) {
      editBtn.addEventListener('click', () => openEditModal(gift.id));
    }

    grid.appendChild(card);
  });

  if (justStolenGiftId) {
    setTimeout(() => {
      justStolenGiftId = null;
    }, 500);
  }
}

function renderQueueStrip() {
  const unpicked = state.unpickedPlayerIds.map((id) => getPlayer(state, id)).filter(Boolean);
  $('queue-count').textContent = String(unpicked.length);
  const container = $('queue-chips');
  container.innerHTML = '';
  if (unpicked.length === 0) {
    const span = document.createElement('span');
    span.className = 'queue-chip';
    span.textContent = state.phase === 'FINAL_STEAL' ? 'Hat is empty — Final Steal!' : 'Last turn in progress!';
    container.appendChild(span);
    return;
  }
  unpicked.forEach((p) => {
    const chip = document.createElement('span');
    chip.className = 'queue-chip';
    chip.textContent = p.name;
    container.appendChild(chip);
  });
}

function renderTicker() {
  const track = $('ticker-track');
  const recent = state.tickerEvents.slice(-5);
  const idle = getIdleTickers(state.rules.tone);
  const items = recent.length > 0 ? [...recent, idle[Math.floor(Math.random() * idle.length)]] : idle;
  const doubled = [...items, ...items]; // seamless loop
  track.innerHTML = doubled
    .map((msg) => `<span>${escapeHtml(msg)}</span><span class="ticker-sep">✦</span>`)
    .join('');
}

// ================= AWARDS VIEW =================

function renderAwards() {
  stopShotClock();
  showView('view-awards');

  const subtitle =
    state.rules.tone === 'pg'
      ? `${state.players.length} friends • ${state.gifts.length} gifts • ${state.totalSteals} steals of holiday glory.`
      : `${state.players.length} degenerates • ${state.gifts.length} gifts • ${state.totalSteals} ruthless steals.`;
  $('awards-subtitle').textContent = subtitle;

  const awards = computeAwards(state);
  const awardsGrid = $('awards-grid');
  awardsGrid.innerHTML = '';
  awards.forEach((a) => {
    const card = document.createElement('article');
    card.className = 'award-card';
    card.innerHTML = `
      <div class="award-emoji">${escapeHtml(a.emoji)}</div>
      <div class="award-title">${escapeHtml(a.title)}</div>
      <div class="award-winner">${escapeHtml(a.winner)}</div>
      <div class="award-stat">${escapeHtml(a.stat)}</div>
      <p class="award-blurb">${escapeHtml(a.blurb)}</p>
    `;
    awardsGrid.appendChild(card);
  });

  $('roster-summary').textContent = `${state.players.length} players matched`;
  const roster = $('final-roster');
  roster.innerHTML = '';
  state.players.forEach((p) => {
    const g = getPlayerGift(state, p.id);
    const isBoss = p.id === state.firstPlayerId;
    const row = document.createElement('div');
    row.className = 'roster-item';
    row.innerHTML = `
      <div class="roster-emoji">${g ? escapeHtml(g.emoji) : '🤷'}</div>
      <div class="roster-meta">
        <div class="roster-player">${isBoss ? '👑 ' : ''}${escapeHtml(p.name)}</div>
        <div class="roster-gift">${g ? escapeHtml(g.name) : 'Walked out empty-handed'}</div>
      </div>
    `;
    roster.appendChild(row);
  });
}

// ================= ACTIONS =================

function startSlotDraw() {
  if (slotRunning || state.unpickedPlayerIds.length === 0) return;
  slotRunning = true;
  pendingChaosAfterSlot = false;

  const poolNames = state.unpickedPlayerIds
    .map((id) => getPlayer(state, id)?.name)
    .filter(Boolean);

  const chosenId =
    state.unpickedPlayerIds[Math.floor(Math.random() * state.unpickedPlayerIds.length)];
  const chosenPlayer = getPlayer(state, chosenId);

  const reel = $('slot-reel');
  const note = $('slot-result-note');
  const actions = $('slot-actions');

  reel.classList.remove('winner');
  note.textContent = 'Spinning the holiday wheel of misfortune…';
  actions.classList.add('hidden');
  openModal('modal-slot');

  // If only 1 player left, short dramatic reveal
  const totalSteps = poolNames.length === 1 ? 6 : 22;
  let step = 0;

  const spinTick = () => {
    step += 1;
    if (step < totalSteps) {
      const randName = poolNames[Math.floor(Math.random() * poolNames.length)];
      reel.textContent = randName;
      playSlotTick(state.rules.sfxEnabled);
      // Accelerate then sharply decelerate
      const progress = step / totalSteps;
      const delay = progress < 0.55 ? 55 : 70 + Math.pow((progress - 0.55) / 0.45, 2) * 280;
      slotTimer = setTimeout(spinTick, delay);
    } else {
      const { player, isFirst } = drawNextPlayer(state, chosenId);
      reel.textContent = player ? player.name : '???';
      reel.classList.add('winner');
      playWinnerDing(state.rules.sfxEnabled);
      burstConfetti({ count: isFirst ? 100 : 55, originY: 0.45 });

      const quip = isFirst
        ? getLine(state.rules.tone, 'drawFirst', { name: player.name })
        : getLine(state.rules.tone, 'drawNext', { name: player.name });

      note.textContent = isFirst ? `👑 #1 FINAL BOSS — ${quip}` : quip;
      addTicker(state, quip);
      saveState(state);
      speakRoast(quip, state.rules.ttsEnabled);

      // Decide if automatic Chaos Twist fires (~25% chance, >=2 gifts open, never back-to-back)
      if (
        state.rules.chaosMode &&
        state.gifts.length >= 2 &&
        state.drawnCount - state.lastChaosDrawnCount >= 2 &&
        Math.random() < 0.25 &&
        pickRandomTwist(state, getStealableGifts)
      ) {
        pendingChaosAfterSlot = true;
      }

      actions.classList.remove('hidden');
      slotRunning = false;
      $('btn-slot-continue').focus();
    }
  };

  spinTick();
}

function finishSlotModal() {
  if (slotRunning) return;
  closeModal('modal-slot');
  renderGame();
  if (pendingChaosAfterSlot) {
    pendingChaosAfterSlot = false;
    setTimeout(() => openChaosModal(true), 240);
  }
}

// Unwrap modal
function renderEmojiAndTagStrips({ emojiStripId, tagStripId, previewId, currentEmoji, selectedTags, onEmoji, onToggleTag }) {
  $(previewId).textContent = currentEmoji;

  const eStrip = $(emojiStripId);
  eStrip.innerHTML = '';
  QUICK_EMOJIS.forEach((em) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `emoji-choice ${em === currentEmoji ? 'active' : ''}`;
    btn.textContent = em;
    btn.addEventListener('click', () => onEmoji(em));
    eStrip.appendChild(btn);
  });

  const tStrip = $(tagStripId);
  tStrip.innerHTML = '';
  TAG_OPTIONS.forEach((tag) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `tag-chip ${selectedTags.has(tag.id) ? 'active' : ''}`;
    btn.textContent = tag.label;
    btn.addEventListener('click', () => onToggleTag(tag.id));
    tStrip.appendChild(btn);
  });
}

function openUnwrapModal() {
  const actor = getPlayer(state, state.activePlayerId);
  if (!actor) return;
  unwrapEmoji = '🎁';
  unwrapEmojiManual = false;
  unwrapTags = new Set();

  $('unwrap-player-prompt').textContent = `What did ${actor.name} just rip open?`;
  $('unwrap-name-input').value = '';
  refreshUnwrapPickers();
  openModal('modal-unwrap');
  setTimeout(() => $('unwrap-name-input').focus(), 40);
}

function refreshUnwrapPickers() {
  renderEmojiAndTagStrips({
    emojiStripId: 'unwrap-emoji-strip',
    tagStripId: 'unwrap-tag-strip',
    previewId: 'unwrap-emoji-preview',
    currentEmoji: unwrapEmoji,
    selectedTags: unwrapTags,
    onEmoji: (em) => {
      unwrapEmoji = em;
      unwrapEmojiManual = true;
      refreshUnwrapPickers();
    },
    onToggleTag: (id) => {
      if (unwrapTags.has(id)) unwrapTags.delete(id);
      else unwrapTags.add(id);
      refreshUnwrapPickers();
    },
  });
}

function handleUnwrapSubmit(e) {
  e.preventDefault();
  const rawName = $('unwrap-name-input').value.trim();
  if (!rawName) return;

  const finalEmoji = unwrapEmojiManual ? unwrapEmoji : matchEmoji(rawName);
  const tags = [...unwrapTags];
  const res = unwrapGift(state, { name: rawName, emoji: finalEmoji, tags });
  if (!res) return;

  closeModal('modal-unwrap');
  playSleighFanfare(state.rules.sfxEnabled);

  const primaryTag = tags[0] || null;
  const quip = primaryTag
    ? getLine(state.rules.tone, 'unwrapByTag', { name: res.actor.name, emoji: res.gift.emoji, gift: res.gift.name }, primaryTag)
    : getLine(state.rules.tone, 'unwrapDefault', { name: res.actor.name, emoji: res.gift.emoji, gift: res.gift.name });

  addTicker(state, quip);
  saveState(state);
  speakRoast(quip, state.rules.ttsEnabled);

  if (res.nextPhase === 'FINAL_STEAL') {
    const boss = getPlayer(state, state.firstPlayerId);
    const bossLine = getLine(state.rules.tone, 'finalBossIntro', { name: boss?.name || 'Player #1' });
    addTicker(state, bossLine);
    saveState(state);
    playAirhorn(state.rules.sfxEnabled);
    burstConfetti({ count: 120, originY: 0.35 });
    showBanner({
      kicker: '👑 FINAL BOSS TURN',
      title: `${boss?.name || 'Player #1'} Gets the Final Steal!`,
      sub: bossLine,
      tone: 'gold',
      duration: 4500,
    });
    renderGame();
    return;
  }

  if (res.nextPhase === 'AWARDS') {
    celebrateAwards();
    return;
  }

  showBanner({
    kicker: 'FRESHLY UNWRAPPED',
    title: `${res.gift.emoji} ${res.gift.name}`,
    sub: quip,
    tone: 'gold',
    duration: 2800,
  });
  renderGame();
}

function handleSteal(giftId) {
  const res = stealGift(state, giftId);
  if (!res) return;

  justStolenGiftId = res.gift.id;
  const stealLine = getLine(state.rules.tone, 'steal', {
    thief: res.thief.name,
    victim: res.victim?.name || 'someone',
    emoji: res.gift.emoji,
    gift: res.gift.name,
  });

  if (res.becameFrozen) {
    const freezeLine = getLine(state.rules.tone, 'freeze', {
      emoji: res.gift.emoji,
      gift: res.gift.name,
      owner: res.thief.name,
    });
    addTicker(state, `${stealLine} — ${freezeLine}`);
    saveState(state);
    playFreezeChime(state.rules.sfxEnabled);
    burstConfetti({ count: 95, colors: ['#6ad1ff', '#fcf7ec', '#f2b705'], originY: 0.38 });
    showBanner({
      kicker: '🧊 FROZEN FOREVER',
      title: `${res.gift.emoji} ${res.gift.name} LOCKED!`,
      sub: freezeLine,
      tone: 'frost',
      duration: 4000,
    });
    speakRoast(freezeLine, state.rules.ttsEnabled);
  } else {
    addTicker(state, stealLine);
    saveState(state);
    playRecordScratch(state.rules.sfxEnabled);
    setTimeout(() => playAirhorn(state.rules.sfxEnabled), 140);
    burstConfetti({ count: 70, originY: 0.32 });
    showBanner({
      kicker: res.wasFinalSteal ? '👑 BUZZER BEATER STEAL' : '🚨 STEAL ALERT',
      title: `${res.thief.name} robbed ${res.victim?.name || 'them'}!`,
      sub: `${res.gift.emoji} ${res.gift.name} • ${res.becameFrozen ? 'FROZEN' : state.rules.maxStealsPerGift > 0 ? `Steal ${res.gift.stealCount}/${state.rules.maxStealsPerGift}` : `Steal #${res.gift.stealCount}`}`,
      tone: 'crimson',
      duration: 3600,
    });
    speakRoast(stealLine, state.rules.ttsEnabled);
  }

  if (res.nextPhase === 'AWARDS') {
    setTimeout(celebrateAwards, 900);
    return;
  }

  renderGame();
}

function handleKeepFinalGift() {
  const res = keepGiftAndEndGame(state);
  if (!res) return;
  const line = getLine(state.rules.tone, 'finalKeep', { name: res.boss?.name || 'Player #1' });
  addTicker(state, line);
  saveState(state);
  celebrateAwards();
}

function celebrateAwards() {
  playWinnerDing(state.rules.sfxEnabled);
  burstConfetti({ count: 160, originY: 0.28, originX: 0.3 });
  burstConfetti({ count: 160, originY: 0.28, originX: 0.7 });
  renderAwards();
}

// ================= CHAOS TWIST MODAL =================

function openChaosModal(isAuto = false) {
  const twist = pickRandomTwist(state, getStealableGifts);
  if (!twist) {
    showBanner({
      kicker: 'NO CHAOS YET',
      title: 'Need a few more open gifts first!',
      tone: 'gold',
      duration: 2400,
    });
    return;
  }

  activeChaosTwist = twist;
  activeChaosPicks = [];

  const text = getTwistText(twist, state.rules.tone);
  $('chaos-title').textContent = `${twist.emoji} ${text.title}`;
  $('chaos-desc').textContent = text.desc;

  playChaosSiren(state.rules.sfxEnabled);
  if (isAuto) speakRoast(`Chaos alert! ${text.title}.`, state.rules.ttsEnabled);

  renderChaosPicker();
  openModal('modal-chaos');
}

function renderChaosPicker() {
  const twist = activeChaosTwist;
  const body = $('chaos-body');
  const confirmBtn = $('btn-chaos-confirm');
  if (!twist) return;

  if (twist.needsPickCount === 0) {
    body.innerHTML = `<p class="chaos-preview-note">Ready to fire immediately. Click Unleash It (or Skip to keep it civil).</p>`;
    confirmBtn.disabled = false;
    return;
  }

  const eligibleGifts = twist.filterGifts(state);
  const pickNeeded = twist.needsPickCount;
  const list = document.createElement('div');
  list.className = 'chaos-picker-list';

  eligibleGifts.forEach((g) => {
    const owner = getPlayer(state, g.ownerId);
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `chaos-pick-btn ${activeChaosPicks.includes(g.id) ? 'selected' : ''}`;
    btn.innerHTML = `
      <span class="chaos-pick-emoji">${escapeHtml(g.emoji)}</span>
      <span class="chaos-pick-meta">
        <div class="chaos-pick-name">${escapeHtml(g.name)}</div>
        <div class="chaos-pick-owner">${escapeHtml(owner?.name || '???')}</div>
      </span>
    `;
    btn.addEventListener('click', () => {
      if (activeChaosPicks.includes(g.id)) {
        activeChaosPicks = activeChaosPicks.filter((id) => id !== g.id);
      } else if (activeChaosPicks.length < pickNeeded) {
        activeChaosPicks.push(g.id);
      } else if (pickNeeded === 1) {
        activeChaosPicks = [g.id];
      } else {
        activeChaosPicks.shift();
        activeChaosPicks.push(g.id);
      }
      renderChaosPicker();
    });
    list.appendChild(btn);
  });

  body.innerHTML = `<div class="field-label">Pick ${pickNeeded} gift${pickNeeded > 1 ? 's' : ''} (${activeChaosPicks.length}/${pickNeeded})</div>`;
  body.appendChild(list);
  confirmBtn.disabled = activeChaosPicks.length !== pickNeeded;
}

function confirmChaosTwist() {
  if (!activeChaosTwist) return;
  const twist = activeChaosTwist;
  const res = applyChaosTwist(state, twist.id, activeChaosPicks);
  closeModal('modal-chaos');
  activeChaosTwist = null;
  activeChaosPicks = [];

  burstConfetti({ count: 100, colors: ['#f2b705', '#d62839', '#6ad1ff'], originY: 0.4 });
  if (twist.id === 'instant_freeze') playFreezeChime(state.rules.sfxEnabled);
  else if (twist.id === 'thaw') playAirhorn(state.rules.sfxEnabled);
  else playSadTrombone(state.rules.sfxEnabled);

  showBanner({
    kicker: `⚡ ${twist.emoji} CHAOS EXECUTED`,
    title: getTwistText(twist, state.rules.tone).title,
    sub: res.summary,
    tone: twist.id === 'instant_freeze' || twist.id === 'ice_shield' ? 'frost' : 'gold',
    duration: 4200,
  });
  speakRoast(res.summary, state.rules.ttsEnabled);
  renderGame();
}

// ================= EDIT GIFT MODAL =================

function openEditModal(giftId) {
  const gift = getGift(state, giftId);
  if (!gift) return;
  editGiftId = gift.id;
  editEmoji = gift.emoji;
  editTags = new Set(gift.tags);

  $('edit-name-input').value = gift.name;
  const select = $('edit-owner-select');
  select.innerHTML = '';
  state.players.forEach((p) => {
    const opt = document.createElement('option');
    opt.value = p.id;
    opt.textContent = p.name;
    opt.selected = p.id === gift.ownerId;
    select.appendChild(opt);
  });

  refreshEditPickers();
  openModal('modal-edit');
}

function refreshEditPickers() {
  renderEmojiAndTagStrips({
    emojiStripId: 'edit-emoji-strip',
    tagStripId: 'edit-tag-strip',
    previewId: 'edit-emoji-preview',
    currentEmoji: editEmoji,
    selectedTags: editTags,
    onEmoji: (em) => {
      editEmoji = em;
      refreshEditPickers();
    },
    onToggleTag: (id) => {
      if (editTags.has(id)) editTags.delete(id);
      else editTags.add(id);
      refreshEditPickers();
    },
  });
}

function handleEditSubmit(e) {
  e.preventDefault();
  if (!editGiftId) return;
  editGift(state, editGiftId, {
    name: $('edit-name-input').value,
    emoji: editEmoji,
    tags: [...editTags],
    ownerId: $('edit-owner-select').value,
  });
  closeModal('modal-edit');
  renderGame();
}

// ================= LATECOMER =================

function handleLatecomerSubmit(e) {
  e.preventDefault();
  const input = $('latecomer-input');
  const err = $('latecomer-error');
  const name = input.value.trim();
  err.textContent = '';
  if (!name) return;
  if (state.players.some((p) => p.name.toLowerCase() === name.toLowerCase())) {
    err.textContent = `"${name}" is already in the game.`;
    return;
  }
  addLatecomer(state, name);
  input.value = '';
  closeModal('modal-latecomer');
  playSleighFanfare(state.rules.sfxEnabled);
  showBanner({
    kicker: 'FASHIONABLY LATE',
    title: `${name} Joined the Chaos!`,
    sub: 'Dropped straight into the mystery draw hat.',
    tone: 'gold',
    duration: 3000,
  });
  renderGame();
}

// ================= INIT & EVENT BINDING =================

function init() {
  // Check saved state
  const saved = loadSavedState();
  if (saved && saved.phase !== 'SETUP' && saved.players.length >= 3) {
    setupPlayers = saved.players.map((p) => p.name);
    setupRules = { ...DEFAULT_RULES, ...saved.rules };
  }

  renderSetup();
  showView('view-setup');

  // Setup player form
  $('add-player-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const input = $('player-name-input');
    addSetupPlayersFromInput(input.value);
    input.value = '';
    input.focus();
  });

  $('load-sample-btn').addEventListener('click', () => {
    setupPlayers = [...SAMPLE_SQUAD];
    $('setup-error').textContent = '';
    renderSetup();
  });

  $('clear-players-btn').addEventListener('click', () => {
    setupPlayers = [];
    $('setup-error').textContent = '';
    renderSetup();
  });

  // Setup rule toggles
  bindSegmented('rule-max-steals', (v) => { setupRules.maxStealsPerGift = Number(v); });
  bindSegmented('rule-steal-back', (v) => { setupRules.noImmediateStealBack = v === 'true'; });
  bindSegmented('rule-final-steal', (v) => { setupRules.playerOneFinalSteal = v === 'true'; });
  bindSegmented('rule-shot-clock', (v) => { setupRules.shotClockSeconds = Number(v); });
  bindSegmented('rule-chaos-mode', (v) => { setupRules.chaosMode = v === 'true'; });
  bindSegmented('rule-tone', (v) => { setupRules.tone = v; });

  $('setup-sfx-toggle').addEventListener('click', () => {
    setupRules.sfxEnabled = !setupRules.sfxEnabled;
    if (setupRules.sfxEnabled) playWinnerDing(true);
    renderSetup();
  });

  $('setup-tts-toggle').addEventListener('click', () => {
    setupRules.ttsEnabled = !setupRules.ttsEnabled;
    if (setupRules.ttsEnabled) {
      const sample = setupRules.tone === 'pg'
        ? "Voice announcer is on! Let's play White Elephant!"
        : "Voice is on! Try not to ruin any friendships tonight.";
      speakRoast(sample, true);
    } else {
      stopSpeech();
    }
    renderSetup();
  });

  $('start-game-btn').addEventListener('click', () => {
    if (setupPlayers.length < 3) {
      $('setup-error').textContent = 'Need at least 3 friends to play!';
      return;
    }
    state = startGame(state, setupPlayers, setupRules);
    playSleighFanfare(state.rules.sfxEnabled);
    renderGame();
  });

  $('resume-game-btn').addEventListener('click', () => {
    const savedGame = loadSavedState();
    if (!savedGame) return;
    state = savedGame;
    if (state.phase === 'AWARDS') renderAwards();
    else renderGame();
  });

  // Live broadcast bar controls
  $('btn-trigger-chaos').addEventListener('click', () => openChaosModal(false));
  $('btn-add-latecomer').addEventListener('click', () => {
    $('latecomer-error').textContent = '';
    $('latecomer-input').value = '';
    openModal('modal-latecomer');
    setTimeout(() => $('latecomer-input').focus(), 40);
  });

  $('btn-undo').addEventListener('click', () => {
    const prev = undoLastAction(state);
    if (!prev) return;
    state = prev;
    playSlotTick(state.rules.sfxEnabled);
    renderGame();
  });

  $('btn-toggle-sfx').addEventListener('click', () => {
    state.rules.sfxEnabled = !state.rules.sfxEnabled;
    saveState(state);
    renderGame();
  });

  $('btn-toggle-tts').addEventListener('click', () => {
    state.rules.ttsEnabled = !state.rules.ttsEnabled;
    if (state.rules.ttsEnabled) {
      speakRoast("Voice is on.", true);
    } else {
      stopSpeech();
    }
    saveState(state);
    renderGame();
  });

  $('btn-fullscreen').addEventListener('click', toggleFullscreen);
  $('btn-reset-game').addEventListener('click', () => openModal('modal-reset'));

  $('shot-clock-pause-btn').addEventListener('click', () => {
    shotClockPaused = !shotClockPaused;
    $('shot-clock-pause-btn').textContent = shotClockPaused ? 'Resume' : 'Pause';
  });

  // Slot modal
  $('btn-slot-continue').addEventListener('click', finishSlotModal);

  // Unwrap modal live auto-emoji matching
  $('unwrap-name-input').addEventListener('input', (e) => {
    if (!unwrapEmojiManual) {
      unwrapEmoji = matchEmoji(e.target.value);
      $('unwrap-emoji-preview').textContent = unwrapEmoji;
      $('unwrap-emoji-strip').querySelectorAll('.emoji-choice').forEach((btn) => {
        btn.classList.toggle('active', btn.textContent === unwrapEmoji);
      });
    }
  });
  $('unwrap-form').addEventListener('submit', handleUnwrapSubmit);

  // Chaos modal
  $('btn-chaos-skip').addEventListener('click', () => {
    closeModal('modal-chaos');
    activeChaosTwist = null;
    activeChaosPicks = [];
  });
  $('btn-chaos-confirm').addEventListener('click', confirmChaosTwist);

  // Edit modal
  $('edit-form').addEventListener('submit', handleEditSubmit);

  // Latecomer modal
  $('latecomer-form').addEventListener('submit', handleLatecomerSubmit);

  // Reset modal
  $('btn-reset-keep').addEventListener('click', () => {
    stopShotClock();
    closeModal('modal-reset');
    setupPlayers = state.players.map((p) => p.name);
    setupRules = { ...state.rules };
    renderSetup();
    showView('view-setup');
  });

  $('btn-reset-restart').addEventListener('click', () => {
    stopShotClock();
    closeModal('modal-reset');
    const names = state.players.map((p) => p.name);
    const rules = { ...state.rules };
    state = startGame(state, names, rules);
    renderGame();
  });

  $('btn-reset-wipe').addEventListener('click', () => {
    stopShotClock();
    closeModal('modal-reset');
    clearSavedState();
    state = createInitialState();
    setupPlayers = [];
    setupRules = { ...DEFAULT_RULES };
    renderSetup();
    showView('view-setup');
  });

  // Awards buttons
  $('btn-play-again').addEventListener('click', () => {
    const names = state.players.map((p) => p.name);
    const rules = { ...state.rules };
    state = startGame(state, names, rules);
    playSleighFanfare(state.rules.sfxEnabled);
    renderGame();
  });

  $('btn-new-setup').addEventListener('click', () => {
    setupPlayers = state.players.map((p) => p.name);
    setupRules = { ...state.rules };
    renderSetup();
    showView('view-setup');
  });

  // Generic close buttons
  document.querySelectorAll('[data-close]').forEach((btn) => {
    btn.addEventListener('click', () => closeModal(btn.dataset.close));
  });

  // Keyboard shortcuts
  document.addEventListener('keydown', (e) => {
    const tag = document.activeElement?.tagName;
    const isTyping = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';

    if (e.key === 'Escape') {
      if (slotRunning) return;
      document.querySelectorAll('.modal-backdrop:not(.hidden)').forEach((m) => {
        if (m.id === 'modal-slot') {
          finishSlotModal();
        } else {
          m.classList.add('hidden');
        }
      });
      return;
    }

    if ((e.key === 'f' || e.key === 'F') && !isTyping && !e.metaKey && !e.ctrlKey && !e.altKey) {
      toggleFullscreen();
    }
  });
}

function toggleFullscreen() {
  try {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  } catch {
    // ignore
  }
}

init();
