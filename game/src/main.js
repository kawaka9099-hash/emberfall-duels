// Emberfall Duels — browser entry point: input, turn flow, AI animation,
// title / help / victory / defeat screens, and deterministic shot staging.

import { CARD_BY_ID } from "./cards.js";
import {
  attack, attackTargets, canPlay, createGame, endTurn, findCreature,
  playCard, spellTargets,
} from "./engine.js";
import { applyAiAction, chooseAiAction, wardenIntent } from "./ai.js";
import {
  boardHtml, cardHtml, esc, handBacksHtml, heroHtml, inspectHtml,
  intentHtml, logHtml, resonanceHtml,
} from "./render.js";
import { isMuted, setMuted, sfx } from "./audio.js";

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const shotMode = params.get("shot"); // title | table | victory | defeat
let seed = Number(params.get("seed")) || Math.floor(Math.random() * 900000) + 1000;
let difficulty = params.get("difficulty") || "duel";

let state = null;
let screen = "title"; // title | game | over
let selectedHand = null;      // hand index awaiting a target / confirmation
let selectedAttacker = null;  // creature uid awaiting a target
let focusedHand = 0;
let busy = false;             // AI turn animating
let message = "";
let attackingUid = null;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function setMessage(text) { message = text; $("message").textContent = text; }

function currentTargets() {
  if (!state || state.phase !== "play" || state.turn !== "player" || busy) return { uids: [], heroes: [] };
  if (selectedHand !== null) {
    const card = CARD_BY_ID[state.player.hand[selectedHand]];
    if (card && card.effect === "damage") {
      const targets = spellTargets(state, "player", card);
      return {
        uids: targets.filter((t) => typeof t === "number"),
        heroes: targets.filter((t) => typeof t === "string").map((t) => t.slice(5)),
      };
    }
  }
  if (selectedAttacker !== null) {
    const targets = attackTargets(state, "player", selectedAttacker);
    return { uids: targets.filter((t) => typeof t === "number"), heroes: targets.includes("hero") ? ["enemy"] : [] };
  }
  return { uids: [], heroes: [] };
}

function render() {
  if (!state) return;
  const targets = currentTargets();
  $("round-banner").textContent = state.phase === "over"
    ? (state.winner === "player" ? "Victory" : "Defeat")
    : `Round ${state.round} · ${state.turn === "player" ? "Your turn" : "Warden's turn"}`;
  $("seed-label").textContent = `Seed ${state.seed} · ${state.difficulty}`;
  $("enemy-hero").innerHTML = heroHtml(state, "enemy");
  $("player-hero").innerHTML = heroHtml(state, "player");
  $("enemy-hero").classList.toggle("targetable", targets.heroes.includes("enemy"));
  $("player-hero").classList.toggle("targetable", targets.heroes.includes("player"));
  $("enemy-hand").innerHTML = handBacksHtml(state.enemy.hand.length);
  $("intent").innerHTML = intentHtml(wardenIntent(state));
  const ui = { selectedAttacker, targetUids: targets.uids, attackingUid };
  $("enemy-board").innerHTML = boardHtml(state, "enemy", ui);
  $("player-board").innerHTML = boardHtml(state, "player", ui);
  renderHand();
  $("resonance-list").innerHTML = resonanceHtml(state);
  $("log").innerHTML = logHtml(state);
  const logEl = $("log");
  logEl.scrollTop = logEl.scrollHeight;
  const p = state.player;
  $("energy-label").innerHTML =
    `Energy ${p.energy}/${p.maxEnergy}<br><span class="pips">${"●".repeat(p.energy)}${"○".repeat(Math.max(0, p.maxEnergy - p.energy))}</span>`;
  $("btn-end").disabled = busy || state.phase !== "play" || state.turn !== "player" || screen !== "game";
  if (message) $("message").textContent = message;
}

function renderHand() {
  const hand = state.player.hand;
  const n = hand.length;
  $("player-hand").innerHTML = hand.map((id, i) => {
    const card = CARD_BY_ID[id];
    const playable = !busy && state.turn === "player" && state.phase === "play" && !canPlay(state, "player", i);
    const classes = [playable ? "playable" : "unplayable"];
    if (selectedHand === i) classes.push("selected");
    if (focusedHand === i && screen === "game") classes.push("focused");
    const tilt = n > 1 ? ((i - (n - 1) / 2) * 2.2).toFixed(1) : 0;
    return cardHtml(card, {
      extraClass: classes.join(" "),
      attrs: `data-hand-index="${i}"`,
      style: selectedHand === i || focusedHand === i ? "" : `transform:rotate(${tilt}deg)`,
      keyHint: String(i + 1),
    });
  }).join("");
}

// Floaters and event feedback ------------------------------------------------
function floaterAt(el, text, cls = "") {
  if (!el) return;
  const rect = el.getBoundingClientRect();
  const div = document.createElement("div");
  div.className = `floater ${cls}`;
  div.textContent = text;
  div.style.left = `${rect.left + rect.width / 2}px`;
  div.style.top = `${rect.top + rect.height / 2}px`;
  $("floaters").appendChild(div);
  setTimeout(() => div.remove(), 1050);
}

function creatureEl(uid) { return document.querySelector(`[data-uid="${uid}"]`); }
function heroEl(side) { return $(side === "enemy" ? "enemy-hero" : "player-hero"); }

function playEvents() {
  const events = state.lastEvents.splice(0);
  for (const e of events) {
    if (e.type === "hero-damage") {
      floaterAt(heroEl(e.side), `-${e.amount}`);
      heroEl(e.side).classList.remove("shake");
      void heroEl(e.side).offsetWidth;
      heroEl(e.side).classList.add("shake");
      sfx.hurt();
    } else if (e.type === "hero-heal") { floaterAt(heroEl(e.side), `+${e.amount}`, "heal"); sfx.heal(); }
    else if (e.type === "creature-damage") floaterAt(creatureEl(e.uid), `-${e.amount}`);
    else if (e.type === "creature-died") { floaterAt(creatureEl(e.uid), "Destroyed", "info"); sfx.death(); }
    else if (e.type === "resonance") { floaterAt(heroEl(e.side), "RESONANCE!", "info"); sfx.resonance(); }
    else if (e.type === "card-played") sfx.play();
    else if (e.type === "attack") sfx.attack();
  }
}

// Player actions -------------------------------------------------------------
function clearSelection() { selectedHand = null; selectedAttacker = null; }

function inspect(card, creature = null) { $("inspect").innerHTML = inspectHtml(card, creature); }

function afterPlayerAction(fallbackMessage) {
  playEvents();
  clearSelection();
  if (state.phase === "over") { render(); showEndScreen(); return; }
  setMessage(fallbackMessage);
  render();
}

function tryPlayHand(index) {
  if (busy || screen !== "game" || state.phase !== "play" || state.turn !== "player") return;
  const card = CARD_BY_ID[state.player.hand[index]];
  if (!card) return;
  inspect(card);
  const problem = canPlay(state, "player", index);
  if (problem) { setMessage(problem); sfx.error(); render(); return; }
  if (card.effect === "damage") {
    selectedHand = index; selectedAttacker = null;
    setMessage(`${card.name}: choose a target (Esc to cancel).`);
    sfx.select(); render(); return;
  }
  const result = playCard(state, "player", index);
  if (!result.ok) { setMessage(result.error); sfx.error(); render(); return; }
  afterPlayerAction(`${card.name} played. Energy left: ${state.player.energy}.`);
}

function trySelectAttacker(uid) {
  const creature = findCreature(state, uid);
  if (!creature) return;
  inspect(CARD_BY_ID[creature.cardId], creature);
  if (busy || screen !== "game" || state.turn !== "player" || state.phase !== "play") return;
  if (creature.owner !== "player") return;
  if (!creature.ready) {
    setMessage(`${CARD_BY_ID[creature.cardId].name} cannot attack yet — creatures rest the turn they arrive (Swift ones don't).`);
    sfx.error(); render(); return;
  }
  selectedAttacker = uid; selectedHand = null;
  const guards = state.enemy.board.some((c) => c.keywords.includes("guard"));
  setMessage(guards
    ? `${CARD_BY_ID[creature.cardId].name}: a Guard blocks the way — attack it first.`
    : `${CARD_BY_ID[creature.cardId].name}: choose a target — a creature, or the Warden itself.`);
  sfx.select(); render();
}

function tryTarget(target) {
  // target: uid number, or "hero:enemy" / "hero:player"
  if (selectedHand !== null) {
    const card = CARD_BY_ID[state.player.hand[selectedHand]];
    const result = playCard(state, "player", selectedHand, target);
    if (!result.ok) { setMessage(result.error); sfx.error(); render(); return; }
    sfx.spell();
    afterPlayerAction(`${card.name} strikes! Energy left: ${state.player.energy}.`);
    return;
  }
  if (selectedAttacker !== null) {
    const attacker = findCreature(state, selectedAttacker);
    const name = attacker ? CARD_BY_ID[attacker.cardId].name : "Creature";
    attackingUid = selectedAttacker;
    const result = attack(state, "player", selectedAttacker, target === "hero:enemy" ? "hero" : target);
    if (!result.ok) { attackingUid = null; setMessage(result.error); sfx.error(); render(); return; }
    render(); playEvents();
    setTimeout(() => { attackingUid = null; render(); }, 440);
    clearSelection();
    if (state.phase === "over") { render(); showEndScreen(); return; }
    setMessage(`${name} attacks! Choose another attacker, play a card, or end your turn.`);
    render();
  }
}

async function playerEndTurn() {
  if (busy || screen !== "game" || state.phase !== "play" || state.turn !== "player") return;
  clearSelection();
  endTurn(state);
  sfx.turn();
  setMessage("The Ash Warden stirs…");
  render();
  busy = true;
  render();
  await sleep(650);
  let guard = 0;
  while (state.phase === "play" && state.turn === "enemy" && guard++ < 40) {
    const action = chooseAiAction(state, "enemy");
    if (!action) break;
    if (action.type === "attack") attackingUid = action.uid;
    const result = applyAiAction(state, action, "enemy");
    if (!result.ok) break;
    render(); playEvents();
    await sleep(720);
    attackingUid = null;
    render();
    await sleep(180);
  }
  if (state.phase === "play" && state.turn === "enemy") endTurn(state);
  busy = false;
  if (state.phase === "over") { render(); showEndScreen(); return; }
  focusedHand = Math.min(focusedHand, Math.max(0, state.player.hand.length - 1));
  setMessage(`Round ${state.round} — your move. The Warden's intent is above its board.`);
  sfx.draw();
  render();
}

// Screens --------------------------------------------------------------------
function showOverlay(html) { $("overlay").innerHTML = html; $("overlay").hidden = false; }
function hideOverlay() { $("overlay").hidden = true; $("overlay").innerHTML = ""; }

function titleCardsHtml() {
  const ids = ["ashwing", "elder-treant", "comet-dragon"];
  return `<div class="title-cards">${ids.map((id, i) =>
    cardHtml(CARD_BY_ID[id], { style: `--tilt:${(i - 1) * 5}deg` })).join("")}</div>`;
}

function showTitle() {
  screen = "title";
  const diffBtn = (key, label) =>
    `<button type="button" data-difficulty="${key}" class="${difficulty === key ? "chosen" : ""}">${label}</button>`;
  showOverlay(`<div class="sheet">
    <h1><span class="flame">◆</span> EMBERFALL DUELS</h1>
    <p class="tagline">A card duel against the Ash Warden, keeper of the last ember.</p>
    <p class="sub">Four elements. One board. Bring the Warden from ${{ story: 26, duel: 30, nightmare: 34 }[difficulty]} health to zero before it does the same to you.</p>
    ${titleCardsHtml()}
    <div class="rules-grid">
      <div class="rule"><strong>⚔ Play &amp; attack</strong>Click a glowing card to play it. Creatures rest a turn, then click one and pick its target. Guard creatures must be attacked first.</div>
      <div class="rule"><strong>◆●▲★ Resonance</strong>Play two cards of one element in a turn: Ember burns, Tide draws, Thorn mends, Star surges energy.</div>
      <div class="rule"><strong>◎ Read the intent</strong>The banner shows the Warden's stance and its biggest affordable threat next turn. Counter it before it lands.</div>
      <div class="rule"><strong>Keyboard</strong><kbd>1</kbd>–<kbd>8</kbd> pick a card, <kbd>Enter</kbd> plays, <kbd>Space</kbd> ends turn, <kbd>H</kbd> help, <kbd>R</kbd> restart.</div>
    </div>
    <div class="difficulty-row">${diffBtn("story", "Story · Warden 26♥")}${diffBtn("duel", "Duel · Warden 30♥")}${diffBtn("nightmare", "Nightmare · Warden 34♥")}</div>
    <button class="big-btn" id="btn-start" type="button">Begin the duel</button>
    <p class="fineprint">Seed ${seed} — add <code>?seed=123</code> to the address for a reproducible shuffle. No downloads, no network: every card is drawn by code.</p>
  </div>`);
  $("btn-start").addEventListener("click", () => startGame(seed));
  document.querySelectorAll("[data-difficulty]").forEach((btn) =>
    btn.addEventListener("click", () => { difficulty = btn.dataset.difficulty; sfx.select(); showTitle(); render(); }));
}

function showHelp() {
  const wasScreen = screen;
  showOverlay(`<div class="sheet">
    <h1 style="font-size:40px">How to play</h1>
    <div class="help-list">
      <p><strong>Goal.</strong> Reduce the Ash Warden to 0 health. You start at 30; energy grows each round (round 1: 3, up to 10) and refills every turn. Draw a card each turn; an empty deck means escalating fatigue damage.</p>
      <p><strong>Creatures</strong> show attack (orange) and health (red). They rest the turn they arrive unless <em>Swift</em>. <em>Guard</em> must be attacked first, <em>Thorn</em> bites back, <em>Drain</em> heals your hero, <em>Blast</em> burns the enemy hero on arrival, <em>Insight</em> draws, <em>Mend</em> heals.</p>
      <p><strong>Resonance.</strong> The second card of one element in a turn triggers its bonus once: ◆ Ember deals 1 to the enemy hero, ● Tide draws, ▲ Thorn restores 2, ★ Star gains 1 energy. Order matters — a cheap same-element card first can arm the bonus.</p>
      <p><strong>Intent.</strong> The banner names the Warden's stance and the strongest card it can afford next turn, from the same brain that plays its turn. Save removal for it, or put a Guard in its way.</p>
      <p><strong>Controls.</strong> Mouse: click cards and targets. Keys: <kbd>1</kbd>–<kbd>8</kbd> select, <kbd>←</kbd>/<kbd>→</kbd> move, <kbd>Enter</kbd> play/confirm, <kbd>Esc</kbd> cancel, <kbd>Space</kbd> end turn, <kbd>M</kbd> mute, <kbd>R</kbd> restart.</p>
    </div>
    <button class="big-btn" id="btn-close-help" type="button">Back to the duel</button>
  </div>`);
  $("btn-close-help").addEventListener("click", () => {
    if (wasScreen === "title") showTitle();
    else if (wasScreen === "over") showEndScreen();
    else hideOverlay();
  });
}

function confetti() {
  const colors = ["#ff7a3c", "#38b6e8", "#57c96b", "#b78cff", "#ffe9a8"];
  for (let i = 0; i < 90; i++) {
    const piece = document.createElement("div");
    piece.className = "confetti";
    piece.style.left = `${Math.random() * 100}vw`;
    piece.style.background = colors[i % colors.length];
    piece.style.animationDuration = `${2.2 + Math.random() * 1.8}s`;
    piece.style.animationDelay = `${Math.random() * 0.7}s`;
    document.body.appendChild(piece);
    setTimeout(() => piece.remove(), 5200);
  }
}

function showEndScreen() {
  screen = "over";
  const won = state.winner === "player";
  const p = state.player;
  const e = state.enemy;
  if (won) { sfx.victory(); if (!shotMode) confetti(); } else sfx.defeat();
  showOverlay(`<div class="sheet">
    <h1 class="${won ? "victory" : "defeat"}">${won ? "★ VICTORY ★" : "DEFEAT"}</h1>
    <p class="tagline">${won
      ? "The Ash Warden crumbles, and the last ember is yours."
      : "The Warden keeps its ember. The ash settles over your board."}</p>
    <p class="sub">Final health — You ${Math.max(0, p.hp)}♥ · Ash Warden ${Math.max(0, e.hp)}♥ · Seed ${state.seed} · ${esc(state.difficulty)}</p>
    <div class="stat-grid">
      <div class="stat"><b>${state.round}</b><span>Rounds</span></div>
      <div class="stat"><b>${p.stats.played}</b><span>Cards played</span></div>
      <div class="stat"><b>${p.stats.damageDealt}</b><span>Damage dealt</span></div>
      <div class="stat"><b>${e.stats.creaturesLost}</b><span>Warden creatures felled</span></div>
      <div class="stat"><b>${p.stats.creaturesLost}</b><span>Your creatures lost</span></div>
    </div>
    <button class="big-btn" id="btn-again" type="button">${won ? "Duel again" : "Try again"}</button>
    <button class="big-btn" id="btn-new-seed" type="button" style="margin-left:12px;background:linear-gradient(180deg,#6b5496,#46257a)">New shuffle</button>
    <p class="fineprint">Same seed, same shuffle — replay it and outplay the Warden's intent.</p>
  </div>`);
  $("btn-again").addEventListener("click", () => startGame(state.seed));
  $("btn-new-seed").addEventListener("click", () => startGame(Math.floor(Math.random() * 900000) + 1000));
}

function startGame(newSeed) {
  seed = newSeed;
  state = createGame(seed, difficulty);
  screen = "game";
  busy = false;
  clearSelection();
  focusedHand = 0;
  hideOverlay();
  setMessage("Your move — play a glowing card, or end your turn. Watch the Warden's intent.");
  render();
}

// Deterministic staging for screenshots (?shot=table|victory|defeat) ---------
function stageShot() {
  state = createGame(seed, difficulty);
  screen = "game";
  // Fast-forward through real engine calls: several rounds of greedy play
  // for both sides until the board is rich, then hand the turn to the player.
  let guard = 0;
  const rich = () => state.turn === "player" && state.round >= 4 &&
    state.player.board.length >= 3 && state.enemy.board.length >= 3 &&
    state.player.hp >= 14 && state.enemy.hp >= 14 && state.player.hand.length >= 4;
  while (state.phase === "play" && guard++ < 300 && !rich()) {
    const side = state.turn;
    // Late in staging the player side holds its hand so the shot shows choices.
    if (side === "player" && state.round >= 4 && state.player.hand.length <= 4) { endTurn(state); continue; }
    const action = chooseAiAction(state, side);
    if (!action || !applyAiAction(state, action, side).ok) endTurn(state);
  }
  if (state.turn === "enemy" && state.phase === "play") endTurn(state);
  state.lastEvents.length = 0;
  // Select the priciest playable hand card so the shot shows a decision.
  const playable = state.player.hand
    .map((id, i) => ({ card: CARD_BY_ID[id], i }))
    .filter(({ i }) => !canPlay(state, "player", i) && CARD_BY_ID[state.player.hand[i]].effect !== "damage")
    .sort((a, b) => b.card.cost - a.card.cost);
  focusedHand = -1;
  if (playable.length) inspect(playable[0].card);
  setMessage(`Round ${state.round} — your move. Read the Warden's intent, then strike.`);
  if (shotMode === "victory" || shotMode === "defeat") {
    const loser = shotMode === "victory" ? state.enemy : state.player;
    loser.hp = 0;
    state.phase = "over";
    state.winner = shotMode === "victory" ? "player" : "enemy";
    render();
    showEndScreen();
    return;
  }
  hideOverlay();
  render();
}

// Input wiring ---------------------------------------------------------------
document.addEventListener("click", (event) => {
  const handEl = event.target.closest("[data-hand-index]");
  if (handEl) { focusedHand = Number(handEl.dataset.handIndex); tryPlayHand(focusedHand); return; }
  const boardEl = event.target.closest("[data-uid]");
  if (boardEl) {
    const uid = Number(boardEl.dataset.uid);
    const targets = currentTargets();
    if (targets.uids.includes(uid)) { tryTarget(uid); return; }
    trySelectAttacker(uid);
    return;
  }
  if (event.target.closest("#enemy-hero") && currentTargets().heroes.includes("enemy")) { tryTarget("hero:enemy"); return; }
  if (event.target.closest("#player-hero") && currentTargets().heroes.includes("player")) { tryTarget("hero:player"); return; }
  if (event.target.closest("#enemy-hero")) inspect({ name: "Ash Warden", element: "ember", kind: "hero", cost: 0, text: "Bring it to 0 health. Its intent banner tells you what it threatens next.", keywords: [] });
});

document.addEventListener("mouseover", (event) => {
  const handEl = event.target.closest("[data-hand-index]");
  if (handEl && state) { inspect(CARD_BY_ID[state.player.hand[Number(handEl.dataset.handIndex)]]); return; }
  const boardEl = event.target.closest("[data-uid]");
  if (boardEl && state) {
    const creature = findCreature(state, Number(boardEl.dataset.uid));
    if (creature) inspect(CARD_BY_ID[creature.cardId], creature);
  }
});

$("btn-end").addEventListener("click", playerEndTurn);
$("btn-help").addEventListener("click", showHelp);
$("btn-restart").addEventListener("click", () => startGame(state ? state.seed : seed));
$("btn-mute").addEventListener("click", () => {
  setMuted(!isMuted());
  $("btn-mute").textContent = isMuted() ? "Sound off (M)" : "Sound on (M)";
});

document.addEventListener("keydown", (event) => {
  if (event.key === "h" || event.key === "H") { showHelp(); return; }
  if (event.key === "m" || event.key === "M") { $("btn-mute").click(); return; }
  if (event.key === "r" || event.key === "R") { startGame(state ? state.seed : seed); return; }
  if (screen === "title" && (event.key === "Enter" || event.key === " ")) { event.preventDefault(); startGame(seed); return; }
  if (screen === "over" && event.key === "Enter") { startGame(state.seed); return; }
  if (screen !== "game" || !state) return;
  if (event.key >= "1" && event.key <= "8") {
    const index = Number(event.key) - 1;
    if (index < state.player.hand.length) { focusedHand = index; inspect(CARD_BY_ID[state.player.hand[index]]); render(); }
  } else if (event.key === "ArrowRight") {
    focusedHand = Math.min(state.player.hand.length - 1, focusedHand + 1);
    if (state.player.hand[focusedHand]) inspect(CARD_BY_ID[state.player.hand[focusedHand]]);
    render();
  } else if (event.key === "ArrowLeft") {
    focusedHand = Math.max(0, focusedHand - 1);
    if (state.player.hand[focusedHand]) inspect(CARD_BY_ID[state.player.hand[focusedHand]]);
    render();
  } else if (event.key === "Enter") {
    event.preventDefault();
    tryPlayHand(focusedHand);
  } else if (event.key === " ") {
    event.preventDefault();
    playerEndTurn();
  } else if (event.key === "Escape") {
    clearSelection();
    setMessage("Selection cancelled.");
    render();
  }
});

// Boot -----------------------------------------------------------------------
state = createGame(seed, difficulty);
if (shotMode === "title") { render(); showTitle(); }
else if (shotMode) stageShot();
else { render(); showTitle(); }
