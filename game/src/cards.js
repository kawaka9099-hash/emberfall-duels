// Card catalogue for Emberfall Duels: four elements, creatures and spells.
// Every card is original to this game. Costs, attack and health are printed
// on the card face; keywords are explained in the help panel and tooltips.

export const ELEMENTS = {
  ember: { name: "Ember", glyph: "◆", color: "#ff7a3c", dark: "#8a3418",
           resonance: "deal 1 damage to the enemy hero" },
  tide:  { name: "Tide",  glyph: "●", color: "#38b6e8", dark: "#14607f",
           resonance: "draw a card" },
  thorn: { name: "Thorn", glyph: "▲", color: "#57c96b", dark: "#256b36",
           resonance: "restore 2 health to your hero" },
  star:  { name: "Star",  glyph: "★", color: "#b78cff", dark: "#55308c",
           resonance: "gain 1 energy this turn" },
};

export const KEYWORDS = {
  swift: "Swift — can attack the turn it is played.",
  guard: "Guard — enemy creatures must attack this first.",
  thorn: "Thorn — attackers take 1 damage back.",
  drain: "Drain — damage it deals heals your hero.",
  blast: "Blast — deals its blast damage when played.",
  draw:  "Insight — draw a card when played.",
  mend:  "Mend — restore health to your hero when played.",
};

// kind: "creature" | "spell". effect names are resolved by engine.js.
export const CARDS = [
  // Ember — aggression and burn
  { id: "cinder-imp",    name: "Cinder Imp",    element: "ember", kind: "creature", cost: 1, atk: 2, hp: 1, keywords: ["swift"], art: "imp",    text: "Swift" },
  { id: "ember-knight",  name: "Ember Knight",  element: "ember", kind: "creature", cost: 3, atk: 3, hp: 4, keywords: [],        art: "knight", text: "A steady blade of the Ash Court." },
  { id: "magma-warden",  name: "Magma Warden",  element: "ember", kind: "creature", cost: 4, atk: 3, hp: 6, keywords: ["guard"], art: "golem",  text: "Guard" },
  { id: "ashwing",       name: "Ashwing",       element: "ember", kind: "creature", cost: 5, atk: 5, hp: 4, keywords: ["blast"], blast: 2, art: "phoenix", text: "Blast 2 to the enemy hero" },
  { id: "ember-bolt",    name: "Ember Bolt",    element: "ember", kind: "spell",    cost: 2, effect: "damage", amount: 3, art: "bolt",   text: "Deal 3 damage to any creature or hero." },
  // Tide — draw and sustain
  { id: "mist-sprite",   name: "Mist Sprite",   element: "tide", kind: "creature", cost: 1, atk: 1, hp: 3, keywords: ["drain"], art: "sprite", text: "Drain" },
  { id: "tide-oracle",   name: "Tide Oracle",   element: "tide", kind: "creature", cost: 2, atk: 2, hp: 3, keywords: ["draw"],  art: "oracle", text: "Insight: draw a card" },
  { id: "wave-serpent",  name: "Wave Serpent",  element: "tide", kind: "creature", cost: 4, atk: 5, hp: 5, keywords: [],        art: "serpent", text: "It arrives with the whole sea behind it." },
  { id: "healing-rain",  name: "Healing Rain",  element: "tide", kind: "spell",    cost: 2, effect: "heal-draw", amount: 5, art: "rain", text: "Restore 5 health. Draw a card." },
  { id: "riptide",       name: "Riptide",       element: "tide", kind: "spell",    cost: 3, effect: "damage", amount: 4, art: "wave",   text: "Deal 4 damage to a creature." , creatureOnly: true },
  // Thorn — walls and retaliation
  { id: "bramble-cub",   name: "Bramble Cub",   element: "thorn", kind: "creature", cost: 2, atk: 2, hp: 4, keywords: ["thorn"], art: "cub",    text: "Thorn" },
  { id: "thorn-dryad",   name: "Thorn Dryad",   element: "thorn", kind: "creature", cost: 3, atk: 3, hp: 3, keywords: ["mend"], mend: 3, art: "dryad", text: "Mend 3" },
  { id: "elder-treant",  name: "Elder Treant",  element: "thorn", kind: "creature", cost: 6, atk: 6, hp: 8, keywords: ["guard", "thorn"], art: "treant", text: "Guard · Thorn" },
  { id: "thorn-snare",   name: "Thorn Snare",   element: "thorn", kind: "spell",    cost: 1, effect: "damage", amount: 2, art: "snare",  text: "Deal 2 damage to a creature.", creatureOnly: true },
  { id: "wild-growth",   name: "Wild Growth",   element: "thorn", kind: "spell",    cost: 2, effect: "buff-all", amount: 1, art: "growth", text: "Your creatures get +1/+1." },
  // Star — tempo and finishers
  { id: "star-pupil",    name: "Star Pupil",    element: "star", kind: "creature", cost: 2, atk: 3, hp: 2, keywords: [],        art: "pupil",  text: "She reads the sky like a hand of cards." },
  { id: "void-archer",   name: "Void Archer",   element: "star", kind: "creature", cost: 3, atk: 4, hp: 2, keywords: ["blast"], blast: 1, art: "archer", text: "Blast 1 to the enemy hero" },
  { id: "comet-dragon",  name: "Comet Dragon",  element: "star", kind: "creature", cost: 7, atk: 8, hp: 6, keywords: ["swift"], art: "dragon", text: "Swift" },
  { id: "starfall",      name: "Starfall",      element: "star", kind: "spell",    cost: 4, effect: "damage-all-enemy", amount: 2, art: "starfall", text: "Deal 2 damage to all enemy creatures." },
  { id: "second-dawn",   name: "Second Dawn",   element: "star", kind: "spell",    cost: 1, effect: "energy-draw", amount: 2, art: "dawn",   text: "Gain 2 energy this turn. Draw a card." },
];

export const CARD_BY_ID = Object.fromEntries(CARDS.map((c) => [c.id, c]));

// A 36-card deck: two copies of most cards, one of each finisher.
export function deckList() {
  const singles = new Set(["elder-treant", "comet-dragon", "starfall", "ashwing"]);
  const list = [];
  for (const card of CARDS) {
    list.push(card.id);
    if (!singles.has(card.id)) list.push(card.id);
  }
  return list; // 20 cards + 16 second copies = 36
}

export function cardValue(card) {
  // Rough worth used by the AI and the intent banner.
  if (card.kind === "creature") {
    let v = card.atk * 1.15 + card.hp + (card.blast || 0) * 1.2 + (card.mend || 0) * 0.7;
    if (card.keywords.includes("guard")) v += 1.6;
    if (card.keywords.includes("swift")) v += 1.2;
    if (card.keywords.includes("thorn")) v += 1.0;
    if (card.keywords.includes("drain")) v += 1.0;
    if (card.keywords.includes("draw")) v += 1.8;
    return v;
  }
  return { damage: card.amount * 1.25, "heal-draw": 4.6, "buff-all": 3.4,
           "damage-all-enemy": 5.2, "energy-draw": 3.2 }[card.effect] || 3;
}
