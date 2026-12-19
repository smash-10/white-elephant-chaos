// Pure game-mechanic Chaos Twists (no drinking/social dares).

export const CHAOS_TWISTS = [
  {
    id: 'freaky_friday',
    emoji: '🔀',
    title: {
      unhinged: 'The Freaky Friday',
      pg: 'Freaky Friday Swap',
    },
    desc: {
      unhinged: 'Two gifts just caught feelings. Pick any 2 gifts on the board and swap their owners right now.',
      pg: 'Pick any 2 gifts on the board and swap their owners immediately!',
    },
    needsPickCount: 2,
    filterGifts: (state) => state.gifts,
    isEligible: (state) => state.gifts.length >= 2,
  },
  {
    id: 'pass_left',
    emoji: '⬅️',
    title: {
      unhinged: 'Musical Chairs, Bitches',
      pg: 'Pass to the Left',
    },
    desc: {
      unhinged: 'Chaos tax! Every unlocked gift rotates one owner to the left. Hope you liked what you had.',
      pg: 'Every unlocked gift shifts one spot to the next unlocked gift\'s owner!',
    },
    needsPickCount: 0,
    filterGifts: (state) => state.gifts.filter((g) => !g.frozen),
    isEligible: (state) => state.gifts.filter((g) => !g.frozen).length >= 3,
  },
  {
    id: 'ice_shield',
    emoji: '🛡️',
    title: {
      unhinged: 'Cockblock Shield',
      pg: 'Holiday Immunity Shield',
    },
    desc: {
      unhinged: 'Pick 1 unlocked gift to wrap in a 1-turn immunity shield. Hands off, vultures.',
      pg: 'Pick 1 unlocked gift to protect with a 1-turn immunity shield!',
    },
    needsPickCount: 1,
    filterGifts: (state) => state.gifts.filter((g) => !g.frozen && g.shieldTurns <= 0),
    isEligible: (state) => state.gifts.some((g) => !g.frozen && g.shieldTurns <= 0),
  },
  {
    id: 'thaw',
    emoji: '🔥',
    title: {
      unhinged: 'Thaw That Bitch',
      pg: 'Holiday Thaw',
    },
    desc: {
      unhinged: 'Nobody is safe! Pick 1 frozen gift to melt back open with 1 steal left.',
      pg: 'Pick 1 frozen gift to unfreeze with 1 steal remaining!',
    },
    needsPickCount: 1,
    filterGifts: (state) => state.gifts.filter((g) => g.frozen),
    isEligible: (state) => state.gifts.some((g) => g.frozen),
  },
  {
    id: 'instant_freeze',
    emoji: '🧊',
    title: {
      unhinged: 'Sudden Death Freeze',
      pg: 'Instant Freeze',
    },
    desc: {
      unhinged: 'Pick 1 unlocked gift and lock it permanently. Congratulations or condolences to the owner.',
      pg: 'Pick 1 unlocked gift to freeze permanently with its current owner!',
    },
    needsPickCount: 1,
    filterGifts: (state) => state.gifts.filter((g) => !g.frozen),
    isEligible: (state) => state.gifts.some((g) => !g.frozen),
  },
  {
    id: 'forced_steal',
    emoji: '🎯',
    title: {
      unhinged: 'Choose Violence',
      pg: 'Mandatory Steal',
    },
    desc: {
      unhinged: 'Unwrapping is banned this turn. Whoever is up MUST rob somebody on the board.',
      pg: 'No unwrapping this turn! The active player must steal an available gift.',
    },
    needsPickCount: 0,
    filterGifts: () => [],
    isEligible: (state, getStealableFn) =>
      state.phase === 'TURN' &&
      Boolean(state.activePlayerId) &&
      !state.forcedSteal &&
      getStealableFn(state, state.activePlayerId).length >= 1,
  },
  {
    id: 'roulette_swap',
    emoji: '🎰',
    title: {
      unhinged: 'Swap Roulette',
      pg: 'Mystery Swap Roulette',
    },
    desc: {
      unhinged: 'The TV randomly swaps 2 unlocked gifts right the hell now. Zero consent.',
      pg: 'Two random unlocked gifts immediately swap owners!',
    },
    needsPickCount: 0,
    filterGifts: (state) => state.gifts.filter((g) => !g.frozen),
    isEligible: (state) => state.gifts.filter((g) => !g.frozen).length >= 2,
  },
];

export function getEligibleTwists(state, getStealableFn) {
  return CHAOS_TWISTS.filter((t) => t.isEligible(state, getStealableFn));
}

export function pickRandomTwist(state, getStealableFn) {
  const pool = getEligibleTwists(state, getStealableFn);
  if (pool.length === 0) return null;
  return pool[Math.floor(Math.random() * pool.length)];
}

export function getTwistText(twist, tone) {
  const key = tone === 'pg' ? 'pg' : 'unhinged';
  return {
    title: twist.title[key],
    desc: twist.desc[key],
  };
}
