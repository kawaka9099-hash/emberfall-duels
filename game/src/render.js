// DOM rendering for Emberfall Duels: cards, heroes, intent, resonance, log.

import { CARD_BY_ID, ELEMENTS, KEYWORDS } from "./cards.js";
import { cardArtSvg, cardBackSvg, heroPortraitSvg } from "./art.js";

export function esc(text) {
  return String(text).replace(/[&<>"']/g, (ch) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
}

function keywordChips(card) {
  if (!card.keywords || !card.keywords.length) return "";
  const label = { swift: "SWIFT", guard: "GUARD", thorn: "THORN", drain: "DRAIN", blast: "BLAST", draw: "INSIGHT", mend: "MEND" };
  return `<div class="kw-row">${card.keywords.map((k) => `<span class="kw">${label[k]}</span>`).join("")}</div>`;
}

// One card face. opts: {creature} for board stats, {extraClass}, {attrs}, {keyHint}
export function cardHtml(card, opts = {}) {
  const el = ELEMENTS[card.element];
  const creature = opts.creature || null;
  const atk = creature ? creature.atk : card.atk;
  const hp = creature ? creature.hp : card.hp;
  const hurt = creature && creature.hp < creature.maxHp;
  const stats = card.kind === "creature"
    ? `<div class="stats"><span class="atk" title="Attack">${atk}</span><span class="kind">${el.name}</span><span class="hp${hurt ? " hurt" : ""}" title="Health">${hp}</span></div>`
    : `<div class="stats"><span></span><span class="kind">${el.name} spell</span><span></span></div>`;
  return `<div class="card ${card.kind}${opts.extraClass ? " " + opts.extraClass : ""}"
      style="--el:${el.color};--el-dark:${el.dark}${opts.style ? ";" + opts.style : ""}" ${opts.attrs || ""}
      title="${esc(card.name)} — ${esc(card.text)}">
    <span class="cost" title="Energy cost">${card.cost}</span>
    <span class="el-glyph" title="${el.name}">${el.glyph}</span>
    <div class="name">${esc(card.name)}</div>
    <div class="art">${cardArtSvg(card)}</div>
    <div class="text">${esc(card.text)}</div>
    ${keywordChips(card)}
    ${stats}
    ${opts.keyHint ? `<span class="key-hint">${opts.keyHint}</span>` : ""}
  </div>`;
}

export function heroHtml(state, side) {
  const s = state[side];
  const pct = Math.max(0, Math.min(100, (s.hp / s.maxHp) * 100));
  return `<div class="portrait">${heroPortraitSvg(side)}</div>
    <div>
      <div class="hero-name">${esc(s.name)}</div>
      <div class="hp-bar"><div class="hp-fill" style="width:${pct}%"></div></div>
      <div class="hp-text">♥ ${Math.max(0, s.hp)} / ${s.maxHp} health</div>
      <div class="hero-sub">Deck ${s.deck.length} · Hand ${s.hand.length} · Board ${s.board.length}/5</div>
    </div>`;
}

export function handBacksHtml(count) {
  return Array.from({ length: count }, () => `<div class="back">${cardBackSvg()}</div>`).join("");
}

export function intentHtml(intent) {
  const threat = intent.threatName
    ? `Next turn it can play <span class="threat">${esc(intent.threatName)}</span> (${intent.threatCost} energy).`
    : "It holds no card it can afford next turn.";
  return `<strong>WARDEN INTENT — ${esc(intent.stance)}.</strong> ${threat} Counter it: Guard up, remove its board, or race its health.`;
}

export function resonanceHtml(state) {
  const s = state.player;
  return Object.entries(ELEMENTS).map(([key, el]) => {
    const played = s.playedThisTurn.filter((e) => e === key).length;
    const cls = s.resonanceUsed ? "spent" : played === 1 ? "armed" : "";
    const mark = s.resonanceUsed ? "used" : played === 1 ? "one more!" : played >= 2 ? "triggered" : "";
    return `<li class="${cls}"><span class="glyph" style="color:${el.color}">${el.glyph}</span>
      <span><strong>${el.name}</strong>: ${el.resonance}${mark ? ` <em>(${mark})</em>` : ""}</span></li>`;
  }).join("");
}

export function inspectHtml(card, creature = null) {
  const el = ELEMENTS[card.element];
  const lines = [
    `<strong style="color:${el.color}">${el.glyph} ${esc(card.name)}</strong> — ${el.name} ${card.kind}, cost ${card.cost}`,
  ];
  if (card.kind === "creature") {
    const atk = creature ? creature.atk : card.atk;
    const hp = creature ? creature.hp : card.hp;
    lines.push(`Attack ${atk} · Health ${hp}${creature ? ` / ${creature.maxHp}` : ""}`);
  }
  lines.push(esc(card.text));
  for (const k of card.keywords || []) lines.push(esc(KEYWORDS[k]));
  lines.push(`<em>Resonance (${el.name}): ${el.resonance}.</em>`);
  return lines.join("<br>");
}

export function logHtml(state) {
  return state.log.slice(-14).map((line) => `<li>${esc(line)}</li>`).join("");
}

export function boardHtml(state, side, ui) {
  const board = state[side].board;
  if (board.length === 0) {
    return `<div class="board-empty">${side === "enemy" ? "The Warden's board is empty — strike its hero!" : "Your board is empty — play a creature."}</div>`;
  }
  return board.map((creature) => {
    const card = CARD_BY_ID[creature.cardId];
    const classes = [];
    if (side === "player" && creature.ready && state.turn === "player" && state.phase === "play") classes.push("ready");
    if (!creature.ready) classes.push("sleeping");
    if (ui.selectedAttacker === creature.uid) classes.push("selected");
    if (ui.targetUids && ui.targetUids.includes(creature.uid)) classes.push("targetable");
    if (ui.attackingUid === creature.uid) classes.push("attacking");
    if (ui.dyingUids && ui.dyingUids.includes(creature.uid)) classes.push("dying");
    return cardHtml(card, {
      creature,
      extraClass: classes.join(" "),
      attrs: `data-board-side="${side}" data-uid="${creature.uid}"`,
      style: `--lunge:${side === "player" ? "-30px" : "30px"}`,
    });
  }).join("");
}
