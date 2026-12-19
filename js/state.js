// Core state store, localStorage persistence, Undo stack, and awards calculation.

import { getAwardCopy } from './copy.js';

export const STORAGE_KEY = 'white_elephant_chaos_v1';
const MAX_UNDO = 50;

export const DEFAULT_RULES = {
  maxStealsPerGift: 3, // 0 = unlimited
  noImmediateStealBack: true,
  playerOneFinalSteal: true,
  shotClockSeconds: 0, // 0 = off
  chaosMode: true,
  tone: 'unhinged', // 'unhinged' | 'pg'
  sfxEnabled: true,
  ttsEnabled: false,
};

function makeId(prefix = 'id') {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}_${Date.now().toString(36)}`;
}

function deepClone(obj) {
  return JSON.parse(JSON.stringify(obj));
}

export function createInitialState() {
  return {
    version: 1,
    phase: 'SETUP', // 'SETUP' | 'READY_TO_DRAW' | 'TURN' | 'FINAL_STEAL' | 'AWARDS'
    rules: { ...DEFAULT_RULES },
    players: [], // { id, name, drawOrder, stealsMade, timesRobbed }
    gifts: [], // { id, name, emoji, tags, ownerId, originalOwnerId, stealCount, frozen, shieldTurns, openedOrder }
    unpickedPlayerIds: [],
    drawnCount: 0,
    firstPlayerId: null,
    activePlayerId: null,
    lastStolenGiftId: null,
    forcedSteal: false,
    totalSteals: 0,
    lastChaosDrawnCount: -2,
    finalStealUsed: false,
    finalStealGiftId: null,
    tickerEvents: [],
    lastRoast: '',
    undoStack: [],
  };
}

export function loadSavedState() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.players)) return null;
    const base = createInitialState();
    return {
      ...base,
      ...parsed,
      rules: { ...DEFAULT_RULES, ...(parsed.rules || {}) },
      undoStack: Array.isArray(parsed.undoStack) ? parsed.undoStack.slice(-MAX_UNDO) : [],
      tickerEvents: Array.isArray(parsed.tickerEvents) ? parsed.tickerEvents.slice(-18) : [],
    };
  } catch {
    return null;
  }
}

export function saveState(state) {
  try {
    // Keep saved payload compact by capping undo snapshots
    const toSave = {
      ...state,
      undoStack: (state.undoStack || []).slice(-MAX_UNDO),
    };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(toSave));
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

export function clearSavedState() {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
}

function pushUndo(state) {
  const snapshot = deepClone({ ...state, undoStack: [] });
  state.undoStack = [...(state.undoStack || []), snapshot].slice(-MAX_UNDO);
}

export function addTicker(state, text) {
  if (!text) return;
  state.lastRoast = text;
  state.tickerEvents = [...(state.tickerEvents || []), text].slice(-14);
}

export function getPlayer(state, playerId) {
  return state.players.find((p) => p.id === playerId) || null;
}

export function getGift(state, giftId) {
  return state.gifts.find((g) => g.id === giftId) || null;
}

export function getPlayerGift(state, playerId) {
  return state.gifts.find((g) => g.ownerId === playerId) || null;
}

export function getStealBlockReason(state, gift, actorId) {
  if (!gift) return 'unavailable';
  if (gift.frozen) return 'frozen';
  if (gift.shieldTurns > 0) return 'shielded';
  if (gift.ownerId === actorId) return 'owned';
  if (
    state.phase === 'TURN' &&
    state.rules.noImmediateStealBack &&
    state.lastStolenGiftId === gift.id
  ) {
    return 'stealback';
  }
  return null;
}

export function getStealableGifts(state, actorId) {
  if (!actorId) return [];
  return state.gifts.filter((g) => getStealBlockReason(state, g, actorId) === null);
}

export function startGame(state, playerNames, rules) {
  const cleanNames = playerNames.map((n) => n.trim()).filter(Boolean);
  const next = createInitialState();
  next.rules = { ...DEFAULT_RULES, ...rules };
  next.players = cleanNames.map((name) => ({
    id: makeId('p'),
    name,
    drawOrder: null,
    stealsMade: 0,
    timesRobbed: 0,
  }));
  next.unpickedPlayerIds = next.players.map((p) => p.id);
  next.phase = 'READY_TO_DRAW';
  next.lastRoast = `${next.players.length} brave souls entered the White Elephant arena.`;
  next.tickerEvents = [next.lastRoast];
  saveState(next);
  return next;
}

export function drawNextPlayer(state, chosenId = null) {
  if (state.unpickedPlayerIds.length === 0) return { state, player: null, isFirst: false };
  pushUndo(state);

  // Decrement active immunity shields at the start of a new drawn turn
  state.gifts.forEach((g) => {
    if (g.shieldTurns > 0) g.shieldTurns = Math.max(0, g.shieldTurns - 1);
  });

  const pickId =
    chosenId && state.unpickedPlayerIds.includes(chosenId)
      ? chosenId
      : state.unpickedPlayerIds[Math.floor(Math.random() * state.unpickedPlayerIds.length)];

  state.unpickedPlayerIds = state.unpickedPlayerIds.filter((id) => id !== pickId);
  state.drawnCount += 1;
  const player = getPlayer(state, pickId);
  if (player) {
    player.drawOrder = state.drawnCount;
  }

  const isFirst = !state.firstPlayerId;
  if (isFirst) {
    state.firstPlayerId = pickId;
  }

  state.activePlayerId = pickId;
  state.lastStolenGiftId = null;
  state.forcedSteal = false;
  state.phase = 'TURN';
  saveState(state);
  return { state, player, isFirst };
}

function advanceAfterTurn(state) {
  state.activePlayerId = null;
  state.lastStolenGiftId = null;
  state.forcedSteal = false;

  if (state.unpickedPlayerIds.length > 0) {
    state.phase = 'READY_TO_DRAW';
    return 'READY_TO_DRAW';
  }

  // All players drawn! Check if Player #1 gets Final Steal.
  if (state.rules.playerOneFinalSteal && state.firstPlayerId) {
    const targets = state.gifts.filter(
      (g) => !g.frozen && g.shieldTurns <= 0 && g.ownerId !== state.firstPlayerId
    );
    if (targets.length > 0) {
      state.phase = 'FINAL_STEAL';
      state.activePlayerId = state.firstPlayerId;
      return 'FINAL_STEAL';
    }
  }

  state.phase = 'AWARDS';
  return 'AWARDS';
}

export function unwrapGift(state, { name, emoji, tags = [] }) {
  const actor = getPlayer(state, state.activePlayerId);
  if (!actor) return null;
  pushUndo(state);

  const gift = {
    id: makeId('g'),
    name: name.trim(),
    emoji: emoji || '🎁',
    tags: Array.isArray(tags) ? [...tags] : [],
    ownerId: actor.id,
    originalOwnerId: actor.id,
    stealCount: 0,
    frozen: false,
    shieldTurns: 0,
    openedOrder: state.gifts.length + 1,
  };
  state.gifts.push(gift);

  const nextPhase = advanceAfterTurn(state);
  saveState(state);
  return { gift, actor, nextPhase };
}

export function stealGift(state, giftId) {
  const actor = getPlayer(state, state.activePlayerId);
  const gift = getGift(state, giftId);
  if (!actor || !gift) return null;
  const reason = getStealBlockReason(state, gift, actor.id);
  if (reason) return null;

  pushUndo(state);

  const victim = getPlayer(state, gift.ownerId);
  const maxSteals = state.rules.maxStealsPerGift;
  let becameFrozen = false;

  if (state.phase === 'FINAL_STEAL') {
    const actorGift = getPlayerGift(state, actor.id);
    gift.ownerId = actor.id;
    if (actorGift) {
      actorGift.ownerId = victim ? victim.id : null;
    }
    gift.stealCount += 1;
    actor.stealsMade += 1;
    if (victim) victim.timesRobbed += 1;
    if (maxSteals > 0 && gift.stealCount >= maxSteals) {
      gift.frozen = true;
      becameFrozen = true;
    }
    state.totalSteals += 1;
    state.finalStealUsed = true;
    state.finalStealGiftId = gift.id;
    state.activePlayerId = null;
    state.lastStolenGiftId = gift.id;
    state.forcedSteal = false;
    state.phase = 'AWARDS';
    saveState(state);
    return { thief: actor, victim, gift, becameFrozen, nextPhase: 'AWARDS', wasFinalSteal: true };
  }

  // Normal TURN steal: thief takes gift, victim becomes the active empty-handed player
  gift.ownerId = actor.id;
  gift.stealCount += 1;
  actor.stealsMade += 1;
  if (victim) victim.timesRobbed += 1;
  state.totalSteals += 1;

  if (maxSteals > 0 && gift.stealCount >= maxSteals) {
    gift.frozen = true;
    becameFrozen = true;
  }

  state.activePlayerId = victim ? victim.id : null;
  state.lastStolenGiftId = gift.id;
  state.forcedSteal = false;
  state.phase = 'TURN';
  saveState(state);
  return { thief: actor, victim, gift, becameFrozen, nextPhase: 'TURN', wasFinalSteal: false };
}

export function keepGiftAndEndGame(state) {
  if (state.phase !== 'FINAL_STEAL') return null;
  pushUndo(state);
  const boss = getPlayer(state, state.firstPlayerId);
  state.finalStealUsed = false;
  state.activePlayerId = null;
  state.phase = 'AWARDS';
  saveState(state);
  return { boss };
}

export function applyChaosTwist(state, twistId, pickedGiftIds = []) {
  pushUndo(state);
  state.lastChaosDrawnCount = state.drawnCount;
  let summary = '';

  if (twistId === 'freaky_friday' && pickedGiftIds.length === 2) {
    const g1 = getGift(state, pickedGiftIds[0]);
    const g2 = getGift(state, pickedGiftIds[1]);
    if (g1 && g2 && g1.id !== g2.id) {
      const p1 = getPlayer(state, g1.ownerId);
      const p2 = getPlayer(state, g2.ownerId);
      const tmp = g1.ownerId;
      g1.ownerId = g2.ownerId;
      g2.ownerId = tmp;
      summary = `${p1?.name || 'Someone'} & ${p2?.name || 'Someone'} swapped ${g1.emoji} ${g1.name} ↔ ${g2.emoji} ${g2.name}!`;
    }
  } else if (twistId === 'pass_left') {
    const unlocked = state.gifts.filter((g) => !g.frozen);
    if (unlocked.length >= 2) {
      const owners = unlocked.map((g) => g.ownerId);
      for (let i = 0; i < unlocked.length; i++) {
        unlocked[i].ownerId = owners[(i + 1) % owners.length];
      }
      summary = `All ${unlocked.length} unlocked gifts just shifted one spot to the left!`;
    }
  } else if (twistId === 'ice_shield' && pickedGiftIds.length === 1) {
    const g = getGift(state, pickedGiftIds[0]);
    if (g) {
      g.shieldTurns = 2; // protects through current turn and next drawn turn
      const owner = getPlayer(state, g.ownerId);
      summary = `🛡️ ${g.emoji} ${g.name} (${owner?.name || 'owner'}) is shielded from steals!`;
    }
  } else if (twistId === 'thaw' && pickedGiftIds.length === 1) {
    const g = getGift(state, pickedGiftIds[0]);
    if (g) {
      g.frozen = false;
      const max = state.rules.maxStealsPerGift;
      if (max > 0 && g.stealCount >= max) {
        g.stealCount = Math.max(0, max - 1);
      }
      summary = `🔥 ${g.emoji} ${g.name} has THAWED! One more steal is back on the menu!`;
    }
  } else if (twistId === 'instant_freeze' && pickedGiftIds.length === 1) {
    const g = getGift(state, pickedGiftIds[0]);
    if (g) {
      g.frozen = true;
      const owner = getPlayer(state, g.ownerId);
      summary = `🧊 ${g.emoji} ${g.name} is INSTANT-FROZEN with ${owner?.name || 'owner'}!`;
    }
  } else if (twistId === 'forced_steal') {
    state.forcedSteal = true;
    const actor = getPlayer(state, state.activePlayerId);
    summary = `🎯 ${actor?.name || 'Active player'} MUST steal this turn! No unwrapping allowed.`;
  } else if (twistId === 'roulette_swap') {
    const unlocked = state.gifts.filter((g) => !g.frozen);
    if (unlocked.length >= 2) {
      const idx1 = Math.floor(Math.random() * unlocked.length);
      let idx2 = Math.floor(Math.random() * unlocked.length);
      while (idx2 === idx1) idx2 = Math.floor(Math.random() * unlocked.length);
      const g1 = unlocked[idx1];
      const g2 = unlocked[idx2];
      const p1 = getPlayer(state, g1.ownerId);
      const p2 = getPlayer(state, g2.ownerId);
      const tmp = g1.ownerId;
      g1.ownerId = g2.ownerId;
      g2.ownerId = tmp;
      summary = `🎰 Roulette swapped ${p1?.name || 'Someone'}'s ${g1.emoji} ${g1.name} with ${p2?.name || 'Someone'}'s ${g2.emoji} ${g2.name}!`;
    }
  }

  if (summary) addTicker(state, summary);
  saveState(state);
  return { summary };
}

export function editGift(state, giftId, { name, emoji, tags, ownerId }) {
  const gift = getGift(state, giftId);
  if (!gift) return null;
  pushUndo(state);

  if (typeof name === 'string' && name.trim()) gift.name = name.trim();
  if (typeof emoji === 'string' && emoji.trim()) gift.emoji = emoji.trim();
  if (Array.isArray(tags)) gift.tags = [...tags];
  if (ownerId && ownerId !== gift.ownerId) {
    // If another gift already belongs to ownerId, swap them so everyone keeps 1 gift
    const otherGift = state.gifts.find((g) => g.id !== gift.id && g.ownerId === ownerId);
    if (otherGift) {
      otherGift.ownerId = gift.ownerId;
    }
    gift.ownerId = ownerId;
  }

  saveState(state);
  return gift;
}

export function addLatecomer(state, name) {
  const clean = name.trim();
  if (!clean) return null;
  pushUndo(state);

  const player = {
    id: makeId('p'),
    name: clean,
    drawOrder: null,
    stealsMade: 0,
    timesRobbed: 0,
  };
  state.players.push(player);
  state.unpickedPlayerIds.push(player.id);

  // If we were waiting for Final Steal, let the latecomer play first
  if (state.phase === 'FINAL_STEAL') {
    state.phase = 'READY_TO_DRAW';
    state.activePlayerId = null;
  }

  addTicker(state, `Latecomer alert: ${clean} just crashed the party!`);
  saveState(state);
  return player;
}

export function undoLastAction(state) {
  if (!state.undoStack || state.undoStack.length === 0) return null;
  const remaining = state.undoStack.slice(0, -1);
  const previous = deepClone(state.undoStack[state.undoStack.length - 1]);
  previous.undoStack = remaining;
  // Preserve current live audio/tone preferences
  previous.rules.sfxEnabled = state.rules.sfxEnabled;
  previous.rules.ttsEnabled = state.rules.ttsEnabled;
  saveState(previous);
  return previous;
}

export function computeAwards(state) {
  const tone = state.rules.tone;
  const awards = [];

  // Biggest Menace: most steals made
  const bySteals = [...state.players].sort((a, b) => b.stealsMade - a.stealsMade);
  if (bySteals[0] && bySteals[0].stealsMade > 0) {
    const c = getAwardCopy(tone, 'menace');
    awards.push({
      emoji: '😈',
      title: c.title,
      winner: bySteals[0].name,
      stat: `${bySteals[0].stealsMade} steal${bySteals[0].stealsMade === 1 ? '' : 's'} pulled`,
      blurb: c.blurb,
    });
  }

  // Most Violated / Most Robbed
  const byRobbed = [...state.players].sort((a, b) => b.timesRobbed - a.timesRobbed);
  if (byRobbed[0] && byRobbed[0].timesRobbed > 0) {
    const c = getAwardCopy(tone, 'violated');
    awards.push({
      emoji: '😭',
      title: c.title,
      winner: byRobbed[0].name,
      stat: `Robbed ${byRobbed[0].timesRobbed} time${byRobbed[0].timesRobbed === 1 ? '' : 's'}`,
      blurb: c.blurb,
    });
  }

  // The Hot Potato: most stolen gift
  const byHot = [...state.gifts].sort((a, b) => b.stealCount - a.stealCount);
  if (byHot[0] && byHot[0].stealCount > 0) {
    const owner = getPlayer(state, byHot[0].ownerId);
    const c = getAwardCopy(tone, 'hotPotato');
    awards.push({
      emoji: byHot[0].emoji,
      title: c.title,
      winner: byHot[0].name,
      stat: `Stolen ${byHot[0].stealCount}x • ended with ${owner?.name || '???'}`,
      blurb: c.blurb,
    });
  }

  // Cold-Blooded Closer: Player #1 used Final Steal
  if (state.finalStealUsed && state.firstPlayerId) {
    const boss = getPlayer(state, state.firstPlayerId);
    const g = getGift(state, state.finalStealGiftId);
    if (boss) {
      const c = getAwardCopy(tone, 'closer');
      awards.push({
        emoji: '👑',
        title: c.title,
        winner: boss.name,
        stat: g ? `Sniped ${g.emoji} ${g.name} at the buzzer` : 'Took the buzzer steal',
        blurb: c.blurb,
      });
    }
  }

  // Certified Trash Collector: finished with cursed / sus / regift / nsfw tag
  const trashGift = state.gifts.find((g) =>
    g.tags.some((t) => t === 'cursed' || t === 'regift' || t === 'sus')
  );
  if (trashGift) {
    const owner = getPlayer(state, trashGift.ownerId);
    const c = getAwardCopy(tone, 'trash');
    awards.push({
      emoji: '🗑️',
      title: c.title,
      winner: owner?.name || 'Someone',
      stat: `Stuck with ${trashGift.emoji} ${trashGift.name}`,
      blurb: c.blurb,
    });
  }

  // Peaceful Wallflower: 0 steals made
  const pacifists = state.players.filter((p) => p.stealsMade === 0);
  if (pacifists.length > 0 && state.totalSteals > 0) {
    const chosen = pacifists[0];
    const c = getAwardCopy(tone, 'wallflower');
    awards.push({
      emoji: '😇',
      title: c.title,
      winner: chosen.name,
      stat: pacifists.length > 1 ? `0 steals (along with ${pacifists.length - 1} other${pacifists.length > 2 ? 's' : ''})` : '0 steals all night',
      blurb: c.blurb,
    });
  }

  // Smooth Operator: ended with a 'good' or 'bougie' gift and robbed 0 times
  const smoothGift = state.gifts.find((g) => {
    const p = getPlayer(state, g.ownerId);
    return p && p.timesRobbed === 0 && g.tags.some((t) => t === 'good' || t === 'bougie');
  });
  if (smoothGift) {
    const owner = getPlayer(state, smoothGift.ownerId);
    const c = getAwardCopy(tone, 'lucky');
    awards.push({
      emoji: '😎',
      title: c.title,
      winner: owner?.name || 'Someone',
      stat: `Unscathed with ${smoothGift.emoji} ${smoothGift.name}`,
      blurb: c.blurb,
    });
  }

  // Fallback if game had zero steals and no tags
  if (awards.length === 0 && state.players.length > 0) {
    const first = state.players[0];
    const g = getPlayerGift(state, first.id);
    awards.push({
      emoji: '🎄',
      title: 'Too Polite to Function',
      winner: 'Literally Everyone',
      stat: `${state.totalSteals} steals total`,
      blurb: g ? `Not a single steal happened. Y'all really just smiled and kept stuff like ${g.name}.` : 'Peace on Earth, zero drama.',
    });
  }

  return awards;
}
