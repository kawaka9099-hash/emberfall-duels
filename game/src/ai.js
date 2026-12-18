// The Ash Warden's brain: greedy, readable, and counterable.
// Its intent banner is computed from the same evaluation, so what the
// banner threatens is what the Warden will actually try to do.

import { CARD_BY_ID, cardValue } from "./cards.js";
import { attack, attackTargets, canPlay, endTurn, findCreature, other, playCard, spellTargets } from "./engine.js";

function boardPower(state, side) {
  return state[side].board.reduce((sum, c) => sum + c.atk * 1.15 + c.hp, 0);
}

// Score one candidate action from `side`'s point of view (higher is better).
export function scoreAction(state, side, action) {
  const me = state[side];
  const foe = state[other(side)];
  if (action.type === "play") {
    const card = CARD_BY_ID[me.hand[action.handIndex]];
    let score = cardValue(card) - card.cost * 0.55;
    // Resonance setup: a second card of an element already played is juicy.
    if (!me.resonanceUsed && me.playedThisTurn.includes(card.element)) score += 2.2;
    if (card.effect === "damage") {
      if (typeof action.target === "string") { // hero
        score += foe.hp <= card.amount ? 100 : card.amount * 0.8 - 1.5;
      } else {
        const victim = findCreature(state, action.target);
        if (!victim) return -99;
        if (victim.owner === side) return -99; // never burn its own
        score += victim.hp <= card.amount ? cardValue(CARD_BY_ID[victim.cardId]) * 0.9 : card.amount * 0.7;
        if (victim.keywords.includes("guard")) score += 1.2;
      }
    }
    if (card.effect === "damage-all-enemy") score += foe.board.length * 2.4 - 2;
    if (card.effect === "buff-all") score += me.board.length * 1.7 - 1;
    if (card.effect === "heal-draw") score += me.hp <= 14 ? 2.5 : -1.2;
    if (card.kind === "creature" && card.keywords.includes("guard") && foe.board.length > me.board.length) score += 1.5;
    return score;
  }
  if (action.type === "attack") {
    const attacker = me.board.find((c) => c.uid === action.uid);
    if (!attacker) return -99;
    if (action.target === "hero") {
      if (foe.hp <= attacker.atk) return 100; // lethal
      let score = attacker.atk * 1.05;
      if (foe.board.length === 0) score += 0.8;
      if (attacker.keywords.includes("drain") && me.hp < me.maxHp) score += 1;
      return score;
    }
    const defender = findCreature(state, action.target);
    if (!defender) return -99;
    const kills = defender.hp <= attacker.atk;
    const dies = attacker.hp <= defender.atk + (defender.keywords.includes("thorn") ? 1 : 0);
    let score = 0;
    if (kills) score += cardValue(CARD_BY_ID[defender.cardId]) * 0.85;
    else score += attacker.atk * 0.55;
    if (dies) score -= cardValue(CARD_BY_ID[attacker.cardId]) * 0.8;
    if (defender.keywords.includes("guard")) score += 1.4; // open the path
    if (defender.atk >= 5) score += 1.2; // remove big threats
    return score;
  }
  return 0; // end turn
}

export function candidateActions(state, side) {
  const actions = [];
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
  return actions;
}

// Choose the Warden's next single action, or null to end its turn.
// Difficulty: story sometimes picks a weaker line; nightmare never does.
export function chooseAiAction(state, side = "enemy") {
  const actions = candidateActions(state, side)
    .map((a) => ({ a, score: scoreAction(state, side, a) }))
    .filter((x) => x.score > 0.35)
    .sort((x, y) => y.score - x.score);
  if (actions.length === 0) return null;
  if (state.difficulty === "story" && actions.length > 1 && state.rng() < 0.35) {
    return actions[Math.min(1, actions.length - 1)].a;
  }
  return actions[0].a;
}

export function applyAiAction(state, action, side = "enemy") {
  if (!action) { endTurn(state); return { ok: true, ended: true }; }
  if (action.type === "play") return playCard(state, side, action.handIndex, action.target);
  return attack(state, side, action.uid, action.target);
}

// Play a whole turn at once (headless tests and simulations).
export function aiTakeWholeTurn(state, side = "enemy") {
  let guard = 0;
  while (state.phase === "play" && state.turn === side && guard++ < 40) {
    const action = chooseAiAction(state, side);
    if (!action) break;
    const result = applyAiAction(state, action, side);
    if (!result.ok) break;
  }
  if (state.phase === "play" && state.turn === side) endTurn(state);
}

// What the banner tells the player: stance plus the priciest threat in hand.
export function wardenIntent(state) {
  const warden = state.enemy;
  const player = state.player;
  const nextEnergy = Math.min(10, 2 + state.round + (state.turn === "player" ? 0 : 1));
  const affordable = warden.hand
    .map((id) => CARD_BY_ID[id])
    .filter((c) => c.cost <= nextEnergy)
    .sort((a, b) => cardValue(b) - cardValue(a));
  const threat = affordable[0] || null;
  let stance = "Gathering strength";
  if (player.hp <= 10) stance = "Hunting for lethal";
  else if (boardPower(state, "enemy") > boardPower(state, "player") + 6) stance = "Pressing the attack";
  else if (warden.hp <= 12) stance = "Guarding its last embers";
  else if (threat && threat.cost >= 5) stance = "Saving for something big";
  return {
    stance,
    threatName: threat ? threat.name : null,
    threatCost: threat ? threat.cost : null,
    handCount: warden.hand.length,
    nextEnergy,
  };
}
