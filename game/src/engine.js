// Pure game engine for Emberfall Duels: no DOM, no timers, fully seeded.
// The browser UI (main.js) and the headless tests both drive this module.

import { CARD_BY_ID, deckList } from "./cards.js";

export const MAX_BOARD = 5;
export const MAX_HAND = 8;

// Deterministic PRNG (mulberry32) so a seed always deals the same game.
export function makeRng(seed) {
  let a = (seed >>> 0) || 1;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffledDeck(rng) {
  const deck = deckList();
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

let uidCounter = 1;
function makeCreature(card, owner) {
  return {
    uid: uidCounter++, cardId: card.id, owner,
    atk: card.atk, hp: card.hp, maxHp: card.hp,
    keywords: [...card.keywords], ready: card.keywords.includes("swift"),
    justPlayed: true,
  };
}

function makeSide(name, hp, deck) {
  return {
    name, hp, maxHp: hp, deck, hand: [], board: [], discard: [],
    energy: 0, maxEnergy: 0, fatigue: 0,
    playedThisTurn: [], resonanceUsed: false,
    stats: { played: 0, damageDealt: 0, creaturesLost: 0 },
  };
}

export function createGame(seed = 1, difficulty = "duel") {
  uidCounter = 1;
  const rng = makeRng(seed);
  const wardenHp = { story: 26, duel: 30, nightmare: 34 }[difficulty] || 30;
  const state = {
    seed, difficulty, rng, round: 1, turn: "player", phase: "play",
    winner: null, log: [], lastEvents: [],
    player: makeSide("You", 30, shuffledDeck(rng)),
    enemy: makeSide("Ash Warden", wardenHp, shuffledDeck(rng)),
  };
  drawCards(state, "player", 4);
  drawCards(state, "enemy", 4);
  startTurn(state, "player", true);
  pushLog(state, `The duel begins. Seed ${seed}. Your move.`);
  return state;
}

export function other(side) { return side === "player" ? "enemy" : "player"; }
export function pushLog(state, text) {
  state.log.push(text);
  if (state.log.length > 60) state.log.shift();
}
function event(state, e) { state.lastEvents.push(e); }

export function drawCards(state, side, n) {
  const s = state[side];
  for (let i = 0; i < n; i++) {
    if (s.deck.length === 0) {
      s.fatigue += 1;
      damageHero(state, side, s.fatigue, "fatigue");
      pushLog(state, `${s.name} is out of cards — fatigue ${s.fatigue}.`);
      continue;
    }
    const id = s.deck.pop();
    if (s.hand.length >= MAX_HAND) {
      s.discard.push(id);
      pushLog(state, `${s.name}'s hand is full; ${CARD_BY_ID[id].name} burns away.`);
    } else s.hand.push(id);
  }
}

export function startTurn(state, side, first = false) {
  const s = state[side];
  state.turn = side;
  s.maxEnergy = Math.min(10, 2 + state.round);
  s.energy = s.maxEnergy;
  s.playedThisTurn = [];
  s.resonanceUsed = false;
  for (const c of s.board) { c.ready = true; c.justPlayed = false; }
  if (!first) drawCards(state, side, 1);
}

export function endTurn(state) {
  if (state.phase !== "play") return;
  const next = other(state.turn);
  if (next === "player") state.round += 1;
  pushLog(state, next === "player" ? `— Round ${state.round}: your turn —` : "— The Ash Warden's turn —");
  startTurn(state, next);
}

export function damageHero(state, side, amount, source = "") {
  const s = state[side];
  s.hp -= amount;
  event(state, { type: "hero-damage", side, amount, source });
  if (s.hp <= 0 && state.phase === "play") {
    state.phase = "over";
    state.winner = other(side);
    pushLog(state, state.winner === "player" ? "The Ash Warden falls. Victory!" : "Your hero falls. Defeat.");
  }
}

export function healHero(state, side, amount) {
  const s = state[side];
  const healed = Math.min(amount, s.maxHp - s.hp);
  s.hp += healed;
  if (healed > 0) event(state, { type: "hero-heal", side, amount: healed });
  return healed;
}

function cleanupDead(state) {
  for (const side of ["player", "enemy"]) {
    const s = state[side];
    const dead = s.board.filter((c) => c.hp <= 0);
    for (const c of dead) {
      s.stats.creaturesLost += 1;
      s.discard.push(c.cardId);
      event(state, { type: "creature-died", side, uid: c.uid, name: CARD_BY_ID[c.cardId].name });
      pushLog(state, `${CARD_BY_ID[c.cardId].name} is destroyed.`);
    }
    s.board = s.board.filter((c) => c.hp > 0);
  }
}

export function damageCreature(state, creature, amount, sourceSide) {
  creature.hp -= amount;
  event(state, { type: "creature-damage", uid: creature.uid, amount });
  if (sourceSide) state[sourceSide].stats.damageDealt += amount;
}

// Which targets a targeted spell may hit: "hero:player" | "hero:enemy" | uid.
export function spellTargets(state, side, card) {
  if (card.effect !== "damage") return [];
  const targets = [];
  for (const s of ["player", "enemy"]) {
    for (const c of state[s].board) targets.push(c.uid);
    if (!card.creatureOnly) targets.push(`hero:${s}`);
  }
  return targets;
}

export function findCreature(state, uid) {
  for (const side of ["player", "enemy"]) {
    const c = state[side].board.find((x) => x.uid === uid);
    if (c) return c;
  }
  return null;
}

export function canPlay(state, side, handIndex) {
  const s = state[side];
  if (state.phase !== "play" || state.turn !== side) return "Not your turn.";
  const card = CARD_BY_ID[s.hand[handIndex]];
  if (!card) return "No such card.";
  if (card.cost > s.energy) return `Needs ${card.cost} energy.`;
  if (card.kind === "creature" && s.board.length >= MAX_BOARD) return "Your board is full (5).";
  if (card.effect === "damage" && spellTargets(state, side, card).length === 0) return "No target.";
  return null;
}

function applyResonance(state, side, element) {
  const s = state[side];
  const foe = other(side);
  s.resonanceUsed = true;
  event(state, { type: "resonance", side, element });
  if (element === "ember") { damageHero(state, foe, 1, "resonance"); pushLog(state, "Ember Resonance: 1 damage to the enemy hero."); }
  if (element === "tide") { drawCards(state, side, 1); pushLog(state, "Tide Resonance: draw a card."); }
  if (element === "thorn") { healHero(state, side, 2); pushLog(state, "Thorn Resonance: restore 2 health."); }
  if (element === "star") { s.energy += 1; pushLog(state, "Star Resonance: gain 1 energy."); }
}

// Play hand[handIndex]; target is a uid / "hero:side" for damage spells.
export function playCard(state, side, handIndex, target = null) {
  const problem = canPlay(state, side, handIndex);
  if (problem) return { ok: false, error: problem };
  const s = state[side];
  const foe = other(side);
  const card = CARD_BY_ID[s.hand[handIndex]];
  if (card.effect === "damage" && !spellTargets(state, side, card).includes(target)) {
    return { ok: false, error: "Choose a target." };
  }
  s.hand.splice(handIndex, 1);
  s.energy -= card.cost;
  s.stats.played += 1;
  const sameElementBefore = s.playedThisTurn.filter((e) => e === card.element).length;
  s.playedThisTurn.push(card.element);
  event(state, { type: "card-played", side, cardId: card.id });
  pushLog(state, `${s.name} plays ${card.name} (${card.cost}).`);

  if (card.kind === "creature") {
    const creature = makeCreature(card, side);
    s.board.push(creature);
    if (card.blast) { damageHero(state, foe, card.blast, "blast"); pushLog(state, `${card.name} blasts the enemy hero for ${card.blast}.`); }
    if (card.mend) { healHero(state, side, card.mend); pushLog(state, `${card.name} mends ${card.mend}.`); }
    if (card.keywords.includes("draw")) drawCards(state, side, 1);
  } else {
    s.discard.push(card.id);
    if (card.effect === "damage") {
      if (typeof target === "string" && target.startsWith("hero:")) {
        damageHero(state, target.slice(5), card.amount, card.id);
        s.stats.damageDealt += card.amount;
      } else {
        const victim = findCreature(state, target);
        if (victim) damageCreature(state, victim, card.amount, side);
      }
    } else if (card.effect === "heal-draw") {
      healHero(state, side, card.amount);
      drawCards(state, side, 1);
    } else if (card.effect === "buff-all") {
      for (const c of s.board) { c.atk += card.amount; c.hp += card.amount; c.maxHp += card.amount; }
      pushLog(state, `${s.name}'s creatures grow +1/+1.`);
    } else if (card.effect === "damage-all-enemy") {
      for (const c of [...state[foe].board]) damageCreature(state, c, card.amount, side);
    } else if (card.effect === "energy-draw") {
      s.energy += card.amount;
      drawCards(state, side, 1);
    }
  }
  cleanupDead(state);
  // Resonance: the second card of one element in a turn, once per turn.
  if (state.phase === "play" && !s.resonanceUsed && sameElementBefore >= 1) {
    applyResonance(state, side, card.element);
  }
  cleanupDead(state);
  return { ok: true, card };
}

// Legal attack targets for a ready creature: uids, plus "hero" when no Guard blocks.
export function attackTargets(state, side, attackerUid) {
  const foe = other(side);
  const attacker = state[side].board.find((c) => c.uid === attackerUid);
  if (!attacker || !attacker.ready || state.turn !== side || state.phase !== "play") return [];
  const guards = state[foe].board.filter((c) => c.keywords.includes("guard"));
  if (guards.length > 0) return guards.map((c) => c.uid);
  return [...state[foe].board.map((c) => c.uid), "hero"];
}

export function attack(state, side, attackerUid, target) {
  const targets = attackTargets(state, side, attackerUid);
  if (!targets.includes(target)) return { ok: false, error: "That attack is not legal." };
  const s = state[side];
  const foe = other(side);
  const attacker = s.board.find((c) => c.uid === attackerUid);
  attacker.ready = false;
  const aName = CARD_BY_ID[attacker.cardId].name;
  event(state, { type: "attack", side, uid: attackerUid, target });
  if (target === "hero") {
    damageHero(state, foe, attacker.atk, "attack");
    s.stats.damageDealt += attacker.atk;
    pushLog(state, `${aName} hits the enemy hero for ${attacker.atk}.`);
    if (attacker.keywords.includes("drain")) healHero(state, side, attacker.atk);
  } else {
    const defender = findCreature(state, target);
    const dName = CARD_BY_ID[defender.cardId].name;
    pushLog(state, `${aName} attacks ${dName} (${attacker.atk} vs ${defender.atk}).`);
    damageCreature(state, defender, attacker.atk, side);
    damageCreature(state, attacker, defender.atk, foe);
    if (defender.keywords.includes("thorn")) damageCreature(state, attacker, 1, foe);
    if (attacker.keywords.includes("drain")) healHero(state, side, attacker.atk);
  }
  cleanupDead(state);
  return { ok: true };
}

export function legalActions(state, side) {
  const actions = [];
  if (state.phase !== "play" || state.turn !== side) return actions;
  state[side].hand.forEach((id, i) => {
    if (canPlay(state, side, i)) return;
    const card = CARD_BY_ID[id];
    if (card.effect === "damage") {
      for (const t of spellTargets(state, side, card)) actions.push({ type: "play", handIndex: i, target: t });
    } else actions.push({ type: "play", handIndex: i, target: null });
  });
  for (const c of state[side].board) {
    for (const t of attackTargets(state, side, c.uid)) actions.push({ type: "attack", uid: c.uid, target: t });
  }
  actions.push({ type: "end" });
  return actions;
}
