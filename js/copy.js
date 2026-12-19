// Dual-tone witty party copy + gift auto-emoji matcher.

export const TAG_OPTIONS = [
  { id: 'cursed', label: '💀 Cursed' },
  { id: 'sus', label: '🤨 Sus' },
  { id: 'regift', label: '♻️ Regift' },
  { id: 'nsfw', label: '🔞 NSFW-ish' },
  { id: 'good', label: '🔥 Actually Good' },
  { id: 'bougie', label: '💸 Bougie' },
];

export const QUICK_EMOJIS = [
  '🎁', '🍾', '🍷', '🥃', '🕯️', '🧦', '🚽', '🍌',
  '🍆', '💀', '🔥', '😂', '🧸', '☕', '🍪', '💸',
  '🎲', '🦄', '🧼', '🎧', '🪴', '🩲', '🍕', '🔪',
];

const EMOJI_RULES = [
  // Drinks & Booze
  [/\b(wine|vino|chardonnay|merlot|cabernet|pinot|prosecco|champagne|bubbly)\b/i, '🍷'],
  [/\b(tequila|whiskey|whisky|bourbon|vodka|rum|gin|scotch|liquor|booze|alcohol|shot|flask|cocktail|margarita|mezcal|sake)\b/i, '🥃'],
  [/\b(beer|ipa|lager|ale|seltzer|claw|keg|brew|pint|koozie|cooler)\b/i, '🍺'],
  [/\b(coffee|espresso|latte|matcha|tea|mug|tumbler|stanley|yeti|kettle|french press|keurig)\b/i, '☕'],
  // Funny / cheeky / bathroom
  [/\b(bidet|toilet|poop|poo|squatty|potty|plunger|bathroom|tp|bum)\b/i, '🚽'],
  [/\b(dildo|vibrator|lube|massager|magic wand|handcuff|bondage|kink|sex|nsfw|boob|butt|ass|dick|penis|cock|stripper|naughty|sexy|adult)\b/i, '🔞'],
  [/\b(banana|cucumber|zucchini|eggplant|sausage)\b/i, '🍌'],
  [/\b(underwear|undies|boxer|briefs|thong|lingerie|bra|panties)\b/i, '🩲'],
  [/\b(condom|trojan|viagra)\b/i, '🔥'],
  [/\b(soap|bath|bomb|bubble|loofah|shower|towel|robe|spa|shampoo|scrub)\b/i, '🧼'],
  [/\b(lotion|cream|serum|skincare|mask|beauty|makeup|lip|balm|perfume|cologne|deodorant)\b/i, '🧴'],
  [/\b(candle|incense|diffuser|wax|scent|wick|yankee)\b/i, '🕯️'],
  // Clothing & Cozy
  [/\b(sock|slipper|croc|shoe|boot|flip flop|sandal)\b/i, '🧦'],
  [/\b(blanket|throw|snuggie|pillow|quilt|sheet|fleece|heating pad)\b/i, '🛋️'],
  [/\b(sweater|hoodie|shirt|tee|jacket|hat|beanie|scarf|glove|mitten|pajama|pj|onesie)\b/i, '🧥'],
  [/\b(sunglass|glasses|shades)\b/i, '🕶️'],
  // Kitchen & Food
  [/\b(air fryer|fryer|instant pot|crockpot|blender|toaster|waffle|mixer|panini|rice cooker|griddle|microwave|kitchen)\b/i, '🍳'],
  [/\b(knife|knives|blade|cleaver|sharpener)\b/i, '🔪'],
  [/\b(pizza|taco|burrito|cheese|charcuterie|bacon|steak|bbq|grill|hot sauce|salsa|ramen|noodle|pasta)\b/i, '🍕'],
  [/\b(chocolate|candy|cookie|brownie|fudge|gummy|gummies|snack|popcorn|pretzel|jerky|nut|chip|sweet)\b/i, '🍪'],
  [/\b(weed|edible|cbd|thc|bong|pipe|420|gummies|vape|lighter|ashtray)\b/i, '🌿'],
  // Tech & Games
  [/\b(speaker|headphone|earbud|airpod|beats|bluetooth|soundbar|vinyl|record)\b/i, '🎧'],
  [/\b(charger|battery|power bank|cable|cord|gadget|usb|lamp|light|led|neon|projector|camera|drone)\b/i, '🔌'],
  [/\b(lego|brick|puzzle|jigsaw)\b/i, '🧩'],
  [/\b(game|cards|uno|monopoly|catan|dice|board|poker|drinking game|trivia|controller|switch|xbox|ps5)\b/i, '🎲'],
  [/\b(book|novel|cookbook|journal|notebook|diary|calendar|planner|pen|bookmark)\b/i, '📚'],
  // Money & Misc
  [/\b(cash|money|dollar|bill|lottery|scratcher|lotto|coin|venmo|crypto)\b/i, '💸'],
  [/\b(gift card|card|voucher|starbucks|amazon|target|visa|coupon|certificate)\b/i, '💳'],
  [/\b(plant|succulent|cactus|flower|bouquet|tree|seed|herb|terrarium)\b/i, '🪴'],
  [/\b(dog|puppy|cat|kitty|pet|treat|collar|leash)\b/i, '🐶'],
  [/\b(shrek|frog|duck|goose|unicorn|dinosaur|dino|penguin|llama|alpaca|sloth|capybara|raccoon|squirrel)\b/i, '🦄'],
  [/\b(plush|stuffed|teddy|bear|doll|squishmallow|toy|figurine|funko)\b/i, '🧸'],
  [/\b(tool|wrench|drill|hammer|screwdriver|tape|flashlight|knife|multitool|duct tape)\b/i, '🛠️'],
  [/\b(ornament|santa|elf|reindeer|snowman|tree|wreath|stocking|christmas|xmas|holiday|grinch)\b/i, '🎄'],
  [/\b(ring|necklace|bracelet|earring|jewelry|watch|gold|silver|diamond)\b/i, '💎'],
  [/\b(bag|tote|backpack|purse|wallet|fanny pack|duffel|luggage)\b/i, '👜'],
  [/\b(art|painting|poster|frame|print|statue|sculpture|decor|clock|mirror)\b/i, '🖼️'],
  [/\b(dumbbell|weight|yoga|gym|fitness|workout|resistance|protein|shaker)\b/i, '💪'],
  [/\b(car|auto|tire|dashboard|air freshener)\b/i, '🚗'],
  [/\b(umbrella|rain|tent|camping|hammock|lantern)\b/i, '⛺'],
  [/\b(pickle|jar|sauce|spice|rub|seasoning|olive oil|honey|jam|syrup)\b/i, '🫙'],
  [/\b(trash|garbage|junk|crap|regift|mystery|weird|cursed|ugly)\b/i, '💀'],
];

export function matchEmoji(giftName) {
  if (!giftName || !giftName.trim()) return '🎁';
  const name = giftName.trim();
  for (const [pattern, emoji] of EMOJI_RULES) {
    if (pattern.test(name)) return emoji;
  }
  return '🎁';
}

function pick(list) {
  return list[Math.floor(Math.random() * list.length)];
}

function fill(template, vars = {}) {
  return template.replace(/\{(\w+)\}/g, (_, k) => (vars[k] !== undefined ? String(vars[k]) : ''));
}

export const COPY = {
  unhinged: {
    drawFirst: [
      '{name} just got fucked into going FIRST. Congrats, you\'re the Final Boss later.',
      '{name} pulls #1! Break the damn seal now and collect your revenge at the end.',
      'Step up, {name}! Going #1 sucks now, but you get the last laugh.',
    ],
    drawNext: [
      '{name}, get your ass up. You\'re on the clock.',
      'Oh hell yes, {name} is up. Somebody\'s about to get robbed.',
      'The slot gods picked {name}. Choose violence or open mystery garbage.',
      '{name} enters the arena. Trust nobody in this living room.',
      'Brace yourselves, {name} is about to ruin somebody\'s night.',
    ],
    unwrapDefault: [
      '{name} popped the cherry on {emoji} {gift}. Already judging it.',
      'Behold: {name} pulled {emoji} {gift}. Worth stealing? Probably not.',
      '{name} opened {emoji} {gift}. Let the petty shit begin.',
    ],
    unwrapByTag: {
      cursed: ['{name} just unleashed {emoji} {gift} onto society. Burn it.'],
      sus: ['{name} opened {emoji} {gift}. Everybody suddenly has questions.'],
      regift: ['{name} got somebody\'s dusty-ass {emoji} {gift}. Classic regift crime.'],
      nsfw: ['{name} pulled {emoji} {gift}. Hope nobody\'s mom is watching the TV.'],
      good: ['WHOA. {name} scored {emoji} {gift}. Countdown to getting robbed starts NOW.'],
      bougie: ['Look at {name} flexing {emoji} {gift} like they didn\'t bring trash.'],
    },
    steal: [
      '{thief} just raw-dogged {victim} out of {emoji} {gift}!',
      'Cold-blooded! {thief} ripped {emoji} {gift} straight out of {victim}\'s hands.',
      'Damn, {thief}! Zero hesitation robbing {victim} for {emoji} {gift}.',
      '{victim} just got mugged by {thief} for {emoji} {gift}. Respect.',
      'Call HR! {thief} fucked over {victim} and took {emoji} {gift}.',
    ],
    freeze: [
      '{emoji} {gift} is FROZEN SOLID. {owner} dies with it now.',
      'LOCKED! Nobody can touch {emoji} {gift} again. {owner} wins that war.',
      'Ice cold finish — {emoji} {gift} belongs to {owner} forever, bitches.',
    ],
    finalBossIntro: [
      'FINAL BOSS TIME: {name} gets ONE last steal to ruin a friendship forever.',
      'The prophecy is fulfilled. {name} holds all the power — swap or walk away.',
    ],
    finalKeep: [
      '{name} kept their shit and showed shocking restraint. Roll the awards!',
    ],
    forcedStealQuip: [
      'No unwrapping this turn, {name}. You HAVE to rob somebody. Pick your victim.',
    ],
    tickerIdle: [
      'Someone definitely spent less than the limit and thinks nobody noticed',
      'Reminder: friendships forged in November die in a White Elephant living room',
      'Unattended gifts WILL be violated by the next asshole in line',
      'Every time someone says "I\'m just glad to be here" they\'re plotting a steal',
      'If you brought something from your junk drawer, we already know it was you',
    ],
    awards: {
      menace: { title: 'Biggest Menace', blurb: 'Woke up today and chose pure violence.' },
      violated: { title: 'Most Violated', blurb: 'Couldn\'t hold onto a gift to save their damn life.' },
      hotPotato: { title: 'The Hot Potato', blurb: 'Passed around more than your sketchy ex.' },
      closer: { title: 'Cold-Blooded Closer', blurb: 'Waited the whole damn night just to strike at the buzzer.' },
      wallflower: { title: 'Peaceful Wallflower', blurb: 'Refused to steal once. Too pure for this feral room.' },
      trash: { title: 'Certified Trash Collector', blurb: 'Leaving the party holding questionable life choices.' },
      lucky: { title: 'Smooth Operator', blurb: 'Somehow walked out with the good shit unscathed.' },
    },
  },
  pg: {
    drawFirst: [
      '{name} drew #1! First to unwrap, and Final Boss for the last steal.',
      'Lucky (or unlucky) #1 goes to {name}! Break the seal!',
    ],
    drawNext: [
      '{name}, you\'re up! Unwrap a mystery or steal from a friend.',
      'The wheel has spoken — {name} takes the floor!',
      'Heads up! {name} is shopping the room right now.',
      'It\'s {name}\'s turn to make a tough holiday choice.',
    ],
    unwrapDefault: [
      '{name} unwrapped {emoji} {gift}! Anyone eyeing it already?',
      'Fresh off the pile: {name} revealed {emoji} {gift}!',
    ],
    unwrapByTag: {
      cursed: ['{name} just discovered {emoji} {gift}. Good luck passing that along!'],
      sus: ['{name} opened {emoji} {gift}. Raising a lot of eyebrows!'],
      regift: ['{name} got {emoji} {gift} — definitely been in a closet since 2022.'],
      nsfw: ['{name} opened {emoji} {gift}. Spicy holiday energy!'],
      good: ['NICE! {name} unwrapped {emoji} {gift}. Target acquired!'],
      bougie: ['Fancy! {name} just uncovered {emoji} {gift}.'],
    },
    steal: [
      '{thief} swiped {emoji} {gift} right out from under {victim}!',
      'BOLD MOVE! {thief} stole {emoji} {gift} from {victim}.',
      'Ooh, {victim} just lost {emoji} {gift} to {thief}!',
    ],
    freeze: [
      '{emoji} {gift} is officially FROZEN with {owner}!',
      'Locked in! {owner} keeps {emoji} {gift} for good.',
    ],
    finalBossIntro: [
      'FINAL STEAL! {name} gets one last chance to trade for any unlocked gift.',
    ],
    finalKeep: [
      '{name} stayed loyal to their gift! Time for the awards ceremony.',
    ],
    forcedStealQuip: [
      'Plot twist, {name}! You must steal an unlocked gift this turn.',
    ],
    tickerIdle: [
      'Breaking: holiday spirit temporarily suspended during active steals',
      'Tip: never get emotionally attached to a gift before it hits max steals',
      'Unwrapped something questionable? That\'s what the next turn is for',
      'Live from the living room: tensions are rising near the gift pile',
    ],
    awards: {
      menace: { title: 'Biggest Menace', blurb: 'Led the room in brazen holiday thievery.' },
      violated: { title: 'Most Robbed', blurb: 'A fan favorite — just never for long.' },
      hotPotato: { title: 'The Hot Potato', blurb: 'The most fiercely fought-over gift of the night.' },
      closer: { title: 'Cold-Blooded Closer', blurb: 'Played the long game and struck on the final turn.' },
      wallflower: { title: 'Peaceful Elf', blurb: 'Didn\'t make a single steal. Santa is proud.' },
      trash: { title: 'Bold Collector', blurb: 'Taking home the most questionable treasure.' },
      lucky: { title: 'Smooth Operator', blurb: 'Walked out smiling with a top-tier haul.' },
    },
  },
};

export function getLine(tone, key, vars = {}, subKey = null) {
  const dict = COPY[tone === 'pg' ? 'pg' : 'unhinged'];
  let bucket = dict[key];
  if (subKey && bucket && typeof bucket === 'object' && !Array.isArray(bucket)) {
    bucket = bucket[subKey];
  }
  if (!Array.isArray(bucket) || bucket.length === 0) return '';
  return fill(pick(bucket), vars);
}

export function getIdleTickers(tone) {
  return COPY[tone === 'pg' ? 'pg' : 'unhinged'].tickerIdle;
}

export function getAwardCopy(tone, key) {
  return COPY[tone === 'pg' ? 'pg' : 'unhinged'].awards[key];
}
