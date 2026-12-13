// main.js — run orchestration for BRASS & BRINE: owns the game state,
// routes between screens (title → dive chart → battle / shop / rest /
// event → reward → … → Admiral Maw), turns clicks and keys into actions,
// and sets up the deterministic ?shot= scenes used for screenshots.
// Combat rules live in combat.js; drawing lives in render.js.

import { CARDS, DRAFT_POOL, RELICS, STARTER_DECK, cardStats } from './cards.js';
import { spawnEnemy } from './enemies.js';
import { generateMap, nodeById, reachableNodes } from './map.js';
import { startCombat, playCard, endTurn, cardNeedsTarget, drawCards } from './combat.js';
import { renderApp } from './render.js';
import { sfx, setMuted, isMuted } from './audio.js';

const params = new URLSearchParams(location.search);
const app = document.getElementById('app');

/** Deterministic rng (mulberry32) so ?seed= makes a run repeatable. */
function makeRng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const pick = (rng, list) => list[Math.floor(rng() * list.length)];
const cardInstance = (id, up = false) => ({ id, up });

/** A brand-new run: starter deck, full hull, empty pockets, fresh chart. */
function newRun(seed) {
  const rng = makeRng(seed);
  return {
    rng, seed, hp: 85, maxHp: 85, gold: 60, floor: 0, battlesWon: 0,
    deck: STARTER_DECK.map((id) => cardInstance(id)),
    relics: [], map: generateMap(rng), currentNodeId: null,
  };
}

const state = {
  screen: 'title', run: null, combat: null, map: null, currentNodeId: null,
  selectedCard: null, floaters: [], shake: false, flashPlayer: false,
  reward: null, shop: null, restOptions: [], eventData: null,
  message: '', showHelp: false, muted: false, busy: false,
};

function draw() {
  state.map = state.run.map;
  state.currentNodeId = state.run.currentNodeId;
  app.innerHTML = renderApp(state);
}

/** Relics the player does not own yet. */
function unownedRelics(run) {
  return Object.keys(RELICS).filter((id) => !run.relics.includes(id));
}

/** Grant a relic, applying its immediate effect (Brass Heart heals). */
function gainRelic(run, id) {
  if (!id || run.relics.includes(id)) return;
  run.relics.push(id);
  if (id === 'heart') { run.maxHp += 12; run.hp = Math.min(run.maxHp, run.hp + 12); }
}

/** Three draft choices, weighted toward commons early, rares late. */
function rollDraftCards(run, count = 3) {
  const cards = [];
  const used = new Set();
  while (cards.length < count) {
    const roll = run.rng();
    const rarity = roll < 0.12 + run.floor * 0.012 ? 'rare' : roll < 0.45 ? 'uncommon' : 'common';
    const pool = DRAFT_POOL.filter((id) => CARDS[id].rarity === rarity && !used.has(id));
    const id = pick(run.rng, pool.length ? pool : DRAFT_POOL);
    used.add(id);
    cards.push(cardInstance(id));
  }
  return cards;
}

/** Enter the room the player travelled to. */
function enterNode(node) {
  const run = state.run;
  run.currentNodeId = node.id;
  run.floor = node.floor;
  node.visited = true;
  state.message = '';
  state.selectedCard = null;
  if (node.type === 'battle' || node.type === 'elite' || node.type === 'boss') {
    state.combat = startCombat(run, node.type, node.floor);
    state.screen = 'battle';
  } else if (node.type === 'shop') {
    state.shop = {
      cards: rollDraftCards(run).map((instance) => ({
        instance, sold: false,
        price: { common: 45, uncommon: 70, rare: 110 }[CARDS[instance.id].rarity] + Math.floor(run.rng() * 15),
      })),
      relic: pick(run.rng, unownedRelics(run)) || null, relicPrice: 140, relicSold: false,
    };
    state.screen = 'shop';
  } else if (node.type === 'rest') {
    const upgradeable = run.deck.filter((inst) => !inst.up);
    state.restOptions = [...upgradeable].sort(() => run.rng() - 0.5).slice(0, 3);
    state.screen = 'rest';
  } else {
    state.eventData = rollEvent(run);
    state.screen = 'event';
  }
  draw();
}

/** The four strange signals, each a real trade-off. */
function rollEvent(run) {
  const events = [
    { icon: '📻', title: 'A VOICE ON THE HYDROPHONE', done: false,
      text: 'A calm voice reads your own name, then coordinates to a sunken pay-chest — guarded by something with too many teeth. It sounds almost helpful.',
      choices: [
        { label: '🤿 Swim for the chest (lose 8 HP, gain 90 gold)', apply: (r) => { r.hp -= 8; r.gold += 90; return 'Teeth, darkness, then gold. Worth it. Probably.'; } },
        { label: '🔇 Kill the hydrophone and sail on', apply: () => 'The voice keeps reading your name for a while. Then it stops.' },
      ] },
    { icon: '🐢', title: 'THE OLD TURTLE', done: false,
      text: 'A turtle the size of a rowboat surfaces beside the sub, a brass key grown into its shell. It regards Mara with ancient, transactional patience.',
      choices: [
        { label: '🍞 Feed it your rations (heal 14 HP)', apply: (r) => { r.hp = Math.min(r.maxHp, r.hp + 14); return 'It eats, sighs bubbles, and tows you through calm water.'; } },
        { label: '🗝️ Pry the key free (gain a relic, lose 6 HP)', apply: (r) => { r.hp -= 6; const id = pick(r.rng, unownedRelics(r)); gainRelic(r, id); return id ? `The key was a ${RELICS[id].name}! The turtle does not forgive you.` : 'Just a key. The turtle is furious.'; } },
      ] },
    { icon: '🫧', title: 'A VENT OF SWEET AIR', done: false,
      text: 'Bubbles rise from a crack in the rock, smelling of rain and hot iron. The crew’s lungs ache. The boiler gauge twitches on its own.',
      choices: [
        { label: '🌡️ Bottle the vent-gas (upgrade a random card)', apply: (r) => { const opts = r.deck.filter((c) => !c.up); if (opts.length) { const c = pick(r.rng, opts); c.up = true; return `${CARDS[c.id].name} comes back stronger!`; } return 'Nothing left to upgrade.'; } },
        { label: '🩹 Rest in the warm current (heal 10 HP)', apply: (r) => { r.hp = Math.min(r.maxHp, r.hp + 10); return 'Warmth, quiet, and ten points of hull-mending calm.'; } },
      ] },
    { icon: '🎰', title: 'THE DROWNED CASINO', done: false,
      text: 'A slot machine sits upright on the seabed, reels glowing, one brass lever polished by a thousand hopeful ghosts. It accepts gold. It promises everything.',
      choices: [
        { label: '🪙 Pull the lever (pay 40 gold, maybe win big)', apply: (r) => { if (r.gold < 40) return 'You cannot afford the ghosts’ price.'; r.gold -= 40; if (r.rng() < 0.45) { r.gold += 130; return 'JACKPOT! Brass coins fountain from the machine!'; } return 'Three skulls. The ghosts applaud politely.'; } },
        { label: '🚶 Walk away from the table', apply: () => 'The reels spin once, sadly, as you leave.' },
      ] },
  ];
  return pick(run.rng, events);
}

/** Turn combat events into floating numbers, shake and sound. */
function presentEvents(events) {
  state.floaters = [];
  state.shake = false;
  state.flashPlayer = false;
  for (const ev of events) {
    if (ev.kind === 'enemyHit' && ev.amount > 0) {
      const idx = state.combat.enemies.indexOf(ev.enemy);
      state.floaters.push({ text: `-${ev.amount}${ev.brine ? ' 🧪' : ''}`, cls: '', x: 58 + idx * 15, y: 30 });
      sfx.hit();
    } else if (ev.kind === 'playerHit' && ev.amount > 0) {
      state.floaters.push({ text: `-${ev.amount}`, cls: 'hurt', x: 15, y: 30 });
      state.flashPlayer = true; state.shake = true; sfx.hurt();
    } else if (ev.kind === 'block' && ev.amount > 0) {
      state.floaters.push({ text: `🛡️ +${ev.amount}`, cls: 'blocked', x: 15, y: 22 }); sfx.block();
    } else if (ev.kind === 'heal') {
      state.floaters.push({ text: `+${ev.amount} HP`, cls: 'heal', x: 15, y: 22 }); sfx.heal();
    } else if (ev.kind === 'burst') {
      state.floaters.push({ text: '💥 BURST!', cls: 'hurt', x: 44, y: 18 }); state.shake = true; sfx.burst();
    }
  }
  setTimeout(() => { state.floaters = []; state.shake = false; state.flashPlayer = false; if (state.screen === 'battle') draw(); }, 1250);
}

/** After a fight resolves: reward draft, victory, or the deep wins. */
function resolveCombatEnd() {
  const run = state.run, combat = state.combat;
  if (!combat.over) return false;
  state.busy = true;
  draw();
  setTimeout(() => {
    state.busy = false;
    if (!combat.won) { state.screen = 'defeat'; sfx.lose(); draw(); return; }
    run.battlesWon++;
    if (run.relics.includes('kettle')) run.hp = Math.min(run.maxHp, run.hp + 4);
    if (combat.kind === 'boss') { state.screen = 'victory'; sfx.win(); draw(); return; }
    let gold = combat.kind === 'elite' ? 55 + Math.floor(run.rng() * 30) : 18 + Math.floor(run.rng() * 22) + run.floor * 2;
    if (run.relics.includes('compass')) gold = Math.round(gold * 1.25);
    run.gold += gold;
    let relic = null;
    if (combat.kind === 'elite') { relic = pick(run.rng, unownedRelics(run)) || null; gainRelic(run, relic); }
    state.reward = { gold, relic, cards: rollDraftCards(run) };
    state.screen = 'reward';
    sfx.coin();
    draw();
  }, 950);
  return true;
}

/** Play a hand card, asking for a target first when the choice matters. */
function tryPlayCard(index) {
  const combat = state.combat;
  if (state.busy || !combat || combat.over) return;
  const instance = combat.hand[index];
  if (!instance) return;
  const stats = cardStats(instance);
  if (stats.cost > combat.energy) { sfx.click(); return; }
  if (state.selectedCard === index) { state.selectedCard = null; draw(); return; }
  const living = combat.enemies.filter((e) => e.hp > 0);
  if (cardNeedsTarget(stats) && living.length > 1) {
    state.selectedCard = index;
    sfx.click();
    draw();
    return;
  }
  state.selectedCard = null;
  sfx.playCard();
  presentEvents(playCard(state.run, combat, index, living[0] || null));
  if (!resolveCombatEnd()) draw();
}

/** Every click in the game, routed by data-action. */
function onAction(action, el) {
  const run = state.run;
  if (action === 'mute') { state.muted = !isMuted(); setMuted(state.muted); draw(); return; }
  if (action === 'help') { state.showHelp = !state.showHelp; draw(); return; }
  if (action === 'start') { sfx.click(); state.screen = 'map'; draw(); return; }
  if (action === 'restart') {
    state.run = newRun(Math.floor(Math.random() * 1e9));
    state.combat = null; state.screen = 'map'; draw(); return;
  }
  if (action === 'node') {
    const node = nodeById(run.map, el.dataset.id);
    if (node && reachableNodes(run.map, run.currentNodeId).includes(node)) { sfx.click(); enterNode(node); }
    return;
  }
  if (action === 'card') { tryPlayCard(Number(el.dataset.index)); return; }
  if (action === 'enemy') {
    if (state.selectedCard === null || state.busy) return;
    const enemy = state.combat.enemies[Number(el.dataset.index)];
    const index = state.selectedCard;
    state.selectedCard = null;
    sfx.playCard();
    presentEvents(playCard(run, state.combat, index, enemy));
    if (!resolveCombatEnd()) draw();
    return;
  }
  if (action === 'end-turn') {
    if (state.busy || !state.combat || state.combat.over) return;
    state.selectedCard = null;
    presentEvents(endTurn(run, state.combat));
    if (!resolveCombatEnd()) draw();
    return;
  }
  if (action === 'reward-card') {
    run.deck.push(state.reward.cards[Number(el.dataset.index)]);
    sfx.coin(); state.screen = 'map'; draw(); return;
  }
  if (action === 'reward-skip' || action === 'leave') { state.screen = 'map'; draw(); return; }
  if (action === 'shop-card') {
    const item = state.shop.cards[Number(el.dataset.index)];
    if (!item.sold && run.gold >= item.price) {
      run.gold -= item.price; item.sold = true; run.deck.push(item.instance);
      state.message = `${CARDS[item.instance.id].name} added to your deck.`; sfx.coin();
    }
    draw(); return;
  }
  if (action === 'shop-relic') {
    if (!state.shop.relicSold && run.gold >= state.shop.relicPrice) {
      run.gold -= state.shop.relicPrice; state.shop.relicSold = true;
      gainRelic(run, state.shop.relic);
      state.message = `${RELICS[state.shop.relic].name} is yours.`; sfx.coin();
    }
    draw(); return;
  }
  if (action === 'shop-heal') {
    if (run.gold >= 40 && run.hp < run.maxHp) {
      run.gold -= 40; run.hp = Math.min(run.maxHp, run.hp + 18);
      state.message = 'Hull patched. +18 HP.'; sfx.heal();
    }
    draw(); return;
  }
  if (action === 'shop-remove') {
    if (run.gold >= 50 && run.deck.length > 5) {
      run.gold -= 50;
      const [gone] = run.deck.splice(Math.floor(run.rng() * run.deck.length), 1);
      state.message = `Scrapped ${CARDS[gone.id].name} from your deck.`; sfx.click();
    }
    draw(); return;
  }
  if (action === 'rest-heal') {
    run.hp = Math.min(run.maxHp, run.hp + Math.round(run.maxHp * 0.3));
    sfx.heal(); state.screen = 'map'; draw(); return;
  }
  if (action === 'rest-upgrade') {
    const instance = state.restOptions[Number(el.dataset.index)];
    if (instance) instance.up = true;
    sfx.coin(); state.screen = 'map'; draw(); return;
  }
  if (action === 'event-choice') {
    const ev = state.eventData;
    if (ev.done) { state.screen = 'map'; draw(); return; }
    const choice = ev.choices[Number(el.dataset.index)];
    state.message = choice.apply(run);
    if (run.hp <= 0) { run.hp = 0; state.screen = 'defeat'; sfx.lose(); draw(); return; }
    ev.done = true;
    ev.choices = [{ label: '🗺️ Back to the dive chart' }];
    sfx.click(); draw(); return;
  }
}

app.addEventListener('click', (event) => {
  const el = event.target.closest('[data-action]');
  if (el && !el.disabled) onAction(el.dataset.action, el);
});

document.addEventListener('keydown', (event) => {
  if (event.key === 'm' || event.key === 'M') onAction('mute', null);
  if (state.screen !== 'battle') return;
  if (event.key === 'e' || event.key === 'E') onAction('end-turn', null);
  const n = Number(event.key);
  if (n >= 1 && n <= 9) tryPlayCard(n - 1);
});

/** A believable mid-run Mara: drafted deck, relics, a dented hull. */
function midRunState(seed) {
  const run = newRun(seed);
  run.floor = 5;
  run.hp = 58; run.maxHp = 85; run.gold = 137; run.battlesWon = 5;
  run.deck = [
    'rivet', 'rivet', 'rivet', 'brace', 'brace', 'brace', 'harpoon', 'wrench',
    'steamjet', 'brinebomb', 'bulkhead', 'doubletap', 'overclock', 'redline',
    'broadside', 'ballast', 'boiler', 'sonar',
  ].map((id, i) => cardInstance(id, i === 8 || i === 13));
  ['gauge', 'plating', 'lanternfish', 'compass'].forEach((id) => gainRelic(run, id));
  // Mark a travelled path so the chart reads as a run in progress.
  let node = run.map.byFloor[0][1];
  for (let floor = 0; floor <= 5; floor++) {
    node.visited = true;
    run.currentNodeId = node.id;
    const next = node.next.map((id) => nodeById(run.map, id));
    if (floor < 5 && next.length) node = next[Math.floor(next.length / 2)];
  }
  state.run = run;
  return run;
}

/** Put a hand-picked, fully playable fight on screen for a screenshot. */
function stageBattle(run, kind, enemyIds, handIds, tweak) {
  state.combat = startCombat(run, kind, run.floor);
  const combat = state.combat;
  combat.enemies = enemyIds.map((id) => spawnEnemy(id, run.floor, run.rng));
  combat.hand = handIds.map((id) => cardInstance(id));
  combat.drawPile = run.deck.slice(0, 9);
  combat.discardPile = run.deck.slice(9, 13);
  tweak(combat);
  state.screen = 'battle';
}

/**
 * ?shot=cover|map|reward|boss — deterministic, real, playable game states
 * (not mockups): the player can keep playing from any of them.
 */
function applyShot(shot, seed) {
  const run = midRunState(seed);
  if (shot === 'map') { state.screen = 'map'; return; }
  if (shot === 'reward') {
    state.reward = {
      gold: 68, relic: 'coil',
      cards: [cardInstance('depthcharge'), cardInstance('redline', true), cardInstance('periscope')],
    };
    gainRelic(run, 'coil');
    state.screen = 'reward';
    return;
  }
  if (shot === 'boss') {
    run.floor = 11; run.hp = 44;
    const bossNode = run.map.byFloor[11][0];
    bossNode.visited = true; run.currentNodeId = bossNode.id;
    stageBattle(run, 'boss', ['maw'], ['redline', 'bulkhead', 'steamjet', 'overclock', 'brinebomb'], (combat) => {
      combat.turn = 4; combat.energy = 3; combat.block = 11; combat.pressure = 8; combat.str = 2;
      const maw = combat.enemies[0];
      maw.hp = 88; maw.maxHp = 132; maw.vuln = 2; maw.brine = 3; maw.moveIndex = 4; // intent: attack 18
      combat.log = ['ADMIRAL MAW rears back — 18 damage incoming! Vent, block, or burst the boiler!'];
    });
    return;
  }
  // cover: a dense mid-run battle, gauge near the red
  stageBattle(run, 'battle', ['crab', 'octo', 'shark'],
    ['steamjet', 'brace', 'redline', 'brinebomb', 'overclock'], (combat) => {
      combat.turn = 3; combat.energy = 2; combat.block = 9; combat.pressure = 7; combat.str = 2;
      const [crab, octo, shark] = combat.enemies;
      crab.hp = 16; crab.maxHp = 30; crab.moveIndex = 2; crab.vuln = 2;   // intent: attack 9
      octo.hp = 27; octo.maxHp = 39; octo.moveIndex = 1; octo.brine = 3;  // intent: attack 6×2
      shark.hp = 34; shark.maxHp = 41; shark.moveIndex = 0; shark.block = 6; // intent: attack 10
      combat.log = ['Pressure 7/10 — three more cards burst the boiler over ALL of them!'];
    });
}

/** Boot: honour ?seed= and ?shot=, otherwise show the title screen. */
function boot() {
  const seed = Number(params.get('seed')) || 20261213;
  const shot = params.get('shot');
  if (shot) {
    applyShot(shot, seed);
  } else {
    state.run = newRun(seed);
    state.screen = 'title';
  }
  draw();
}

boot();
