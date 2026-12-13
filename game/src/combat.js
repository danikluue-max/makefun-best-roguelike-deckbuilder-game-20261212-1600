// combat.js — turn-based fighting and the signature PRESSURE gauge.
// Every card Mara plays pumps the boiler: +1 Pressure. At 10 the boiler
// BURSTS — big damage to every enemy, but the hull takes a knock. Vent
// cards bleed Pressure off for safety or Block; Redline-style cards cash
// Pressure in as damage. Riding the gauge near the red is the whole game.

import { cardStats } from './cards.js';
import { currentIntent, spawnEnemy, NORMAL_POOL, ELITE_POOL } from './enemies.js';

export const PRESSURE_MAX = 10;
export const BURST_DAMAGE = 14;
export const BURST_SELF_DAMAGE = 3;

/** Fisher-Yates shuffle driven by the run's seeded rng. */
export function shuffle(deck, rng) {
  const pile = [...deck];
  for (let i = pile.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [pile[i], pile[j]] = [pile[j], pile[i]];
  }
  return pile;
}

/** Choose who shows up: 1-3 normals, one elite, or Admiral Maw. */
export function rollEncounter(kind, floor, rng) {
  if (kind === 'boss') return [spawnEnemy('maw', floor, rng)];
  if (kind === 'elite') {
    const id = ELITE_POOL[Math.floor(rng() * ELITE_POOL.length)];
    return [spawnEnemy(id, floor, rng)];
  }
  const count = floor < 2 ? 1 : floor < 8 ? 1 + Math.floor(rng() * 2) : 2 + (rng() < 0.4 ? 1 : 0); // 1 early, up to 3 deep
  const foes = [];
  for (let i = 0; i < count; i++) {
    foes.push(spawnEnemy(NORMAL_POOL[Math.floor(rng() * NORMAL_POOL.length)], floor, rng));
  }
  return foes;
}

/** Set up a fresh fight: shuffle the deck in, apply relic openers, draw 5. */
export function startCombat(run, kind, floor) {
  const combat = {
    kind, floor, turn: 1, over: false, won: false,
    enemies: rollEncounter(kind, floor, run.rng),
    drawPile: shuffle(run.deck, run.rng), hand: [], discardPile: [], exhaustPile: [],
    energy: 3, maxEnergy: 3, block: 0, str: 0, weak: 0, vuln: 0,
    pressure: 0, drawBonus: 0, log: [],
  };
  if (run.relics.includes('plating')) combat.block += 8;
  if (run.relics.includes('gloves')) combat.str += 1;
  if (run.relics.includes('anchor')) combat.pressure = 3;
  if (run.relics.includes('bell')) combat.enemies.forEach((e) => { e.vuln += 1; });
  if (run.relics.includes('coil')) combat.energy += 1;
  drawCards(run, combat, 5 + (run.relics.includes('lanternfish') ? 1 : 0));
  logLine(combat, kind === 'boss' ? 'ADMIRAL MAW rises from the trench!' : 'Something moves in the dark water…');
  return combat;
}

export function logLine(combat, text) {
  combat.log.unshift(text);
  combat.log = combat.log.slice(0, 4);
}

/** Draw n cards, reshuffling the discard pile when the deck runs dry. */
export function drawCards(run, combat, n) {
  for (let i = 0; i < n; i++) {
    if (combat.hand.length >= 10) return;
    if (combat.drawPile.length === 0) {
      if (combat.discardPile.length === 0) return;
      combat.drawPile = shuffle(combat.discardPile, run.rng);
      combat.discardPile = [];
      logLine(combat, 'Discard pile shuffled back into the deck.');
    }
    combat.hand.push(combat.drawPile.pop());
  }
}

/** Damage to one enemy after Strength, Vulnerable and Block. Returns HP lost. */
export function damageEnemy(run, combat, enemy, raw, events) {
  let amount = Math.max(0, raw + combat.str - (combat.weak > 0 ? 2 : 0));
  if (enemy.vuln > 0) amount = Math.floor(amount * 1.5);
  const blocked = Math.min(enemy.block, amount);
  enemy.block -= blocked;
  const lost = amount - blocked;
  enemy.hp -= lost;
  events.push({ kind: 'enemyHit', enemy, amount: lost, blocked });
  if (enemy.hp <= 0) logLine(combat, `${enemy.name} sinks!`);
  return lost;
}

/** Damage to Mara after her Block. Returns HP lost. */
export function damagePlayer(run, combat, raw, events) {
  let amount = raw;
  if (combat.vuln > 0) amount = Math.floor(amount * 1.5);
  const blocked = Math.min(combat.block, amount);
  combat.block -= blocked;
  const lost = amount - blocked;
  run.hp -= lost;
  events.push({ kind: 'playerHit', amount: lost, blocked });
  return lost;
}

/** Pump the gauge; at the red line the boiler bursts over every enemy. */
export function addPressure(run, combat, amount, events) {
  combat.pressure += amount;
  if (combat.pressure >= PRESSURE_MAX) {
    combat.pressure = 0;
    const dmg = BURST_DAMAGE + (run.relics.includes('gauge') ? 6 : 0);
    logLine(combat, `💥 OVERPRESSURE BURST! ${dmg} damage to ALL enemies!`);
    events.push({ kind: 'burst', amount: dmg });
    for (const enemy of combat.enemies.filter((e) => e.hp > 0)) {
      const blocked = Math.min(enemy.block, dmg);
      enemy.block -= blocked;
      enemy.hp -= dmg - blocked;
      events.push({ kind: 'enemyHit', enemy, amount: dmg - blocked, blocked });
      if (enemy.hp <= 0) logLine(combat, `${enemy.name} sinks!`);
    }
    run.hp -= BURST_SELF_DAMAGE;
    events.push({ kind: 'playerHit', amount: BURST_SELF_DAMAGE, blocked: 0 });
    logLine(combat, `The hull groans: Mara takes ${BURST_SELF_DAMAGE}.`);
  }
}

/** Does this card need the player to pick an enemy first? */
export function cardNeedsTarget(stats) {
  return !stats.aoe && Boolean(stats.dmg || stats.vuln || stats.weak || stats.brine);
}

/**
 * Play hand[handIndex] at target (an enemy, or null for untargeted cards).
 * Returns animation events for the renderer; mutates run + combat.
 */
export function playCard(run, combat, handIndex, target) {
  const events = [];
  const instance = combat.hand[handIndex];
  if (!instance || combat.over) return events;
  const s = cardStats(instance);
  if (s.cost > combat.energy) return events;
  const living = combat.enemies.filter((e) => e.hp > 0);
  const targets = s.aoe ? living : (target && target.hp > 0 ? [target] : living.slice(0, 1));

  combat.energy -= s.cost;
  combat.hand.splice(handIndex, 1);
  (s.exhaust ? combat.exhaustPile : combat.discardPile).push(instance);
  events.push({ kind: 'cardPlayed', name: s.name });

  // Pressure first: the card's own pump counts toward its per-Pressure bonus,
  // and a burst resolves before the card lands — plan around the red line!
  const pressureBefore = combat.pressure;
  addPressure(run, combat, 1, events);
  const pressureForBonus = Math.max(pressureBefore + 1, combat.pressure);

  if (s.ventAll) {
    const vented = combat.pressure;
    combat.pressure = 0;
    combat.block += vented * (s.blockPerVent || 0);
    logLine(combat, `Vented ${vented} Pressure into ${vented * (s.blockPerVent || 0)} Block.`);
    events.push({ kind: 'block', amount: vented * (s.blockPerVent || 0) });
  }
  if (s.vent) combat.pressure = Math.max(0, combat.pressure - s.vent);
  if (s.block) { combat.block += s.block; events.push({ kind: 'block', amount: s.block }); }
  if (s.energy) combat.energy += s.energy;
  if (s.heal) { run.hp = Math.min(run.maxHp, run.hp + s.heal); events.push({ kind: 'heal', amount: s.heal }); }
  if (s.str) { combat.str += s.str; logLine(combat, `Mara gains ${s.str} Strength.`); }
  if (s.drawPower) { combat.drawBonus += s.drawPower; logLine(combat, 'Periscope up: +1 card each turn.'); }

  for (const enemy of targets) {
    if (enemy.hp <= 0) continue;
    if (s.dmg) {
      const perHit = s.dmg + (s.perPressure ? s.perPressure * pressureForBonus : 0);
      for (let h = 0; h < (s.hits || 1) && enemy.hp > 0; h++) damageEnemy(run, combat, enemy, perHit, events);
    }
    if (enemy.hp > 0) {
      if (s.vuln) enemy.vuln += s.vuln;
      if (s.weak) enemy.weak += s.weak;
      if (s.brine) enemy.brine += s.brine;
    }
  }
  if (s.draw) drawCards(run, combat, s.draw);
  checkCombatEnd(run, combat);
  return events;
}

/** Win when every enemy is sunk; lose when Mara's HP hits zero. */
export function checkCombatEnd(run, combat) {
  if (combat.enemies.every((e) => e.hp <= 0)) { combat.over = true; combat.won = true; }
  if (run.hp <= 0) { run.hp = 0; combat.over = true; combat.won = false; }
}

/**
 * End Mara's turn: hand discards, Brine ticks, then each living enemy acts
 * on the intent it was showing, statuses count down, and a new turn begins
 * with fresh Energy, Block cleared and 5 new cards.
 */
export function endTurn(run, combat) {
  const events = [];
  if (combat.over) return events;
  combat.discardPile.push(...combat.hand);
  combat.hand = [];

  for (const enemy of combat.enemies) {
    if (enemy.hp > 0 && enemy.brine > 0) {
      enemy.hp -= enemy.brine;
      events.push({ kind: 'enemyHit', enemy, amount: enemy.brine, blocked: 0, brine: true });
      logLine(combat, `Brine eats ${enemy.name} for ${enemy.brine}.`);
      enemy.brine = Math.max(0, enemy.brine - 1);
      if (enemy.hp <= 0) logLine(combat, `${enemy.name} sinks!`);
    }
  }
  checkCombatEnd(run, combat);
  if (combat.over) return events;

  for (const enemy of combat.enemies) {
    if (enemy.hp <= 0 || run.hp <= 0) continue;
    enemy.block = 0;
    const move = currentIntent(enemy);
    enemy.moveIndex++;
    if (move.kind === 'attack') {
      const each = Math.max(0, move.dmg + enemy.str - (enemy.weak > 0 ? 2 : 0));
      for (let h = 0; h < (move.hits || 1); h++) {
        const lost = damagePlayer(run, combat, each, events);
        logLine(combat, `${enemy.name} hits Mara for ${lost}.`);
      }
    } else if (move.kind === 'defend') {
      enemy.block += move.block;
      logLine(combat, `${enemy.name} braces (+${move.block} Block).`);
    } else if (move.kind === 'buff') {
      enemy.str += move.str;
      logLine(combat, `${enemy.name} grows stronger (+${move.str} Strength).`);
    } else {
      if (move.weak) combat.weak += move.weak;
      if (move.vuln) combat.vuln += move.vuln;
      logLine(combat, `${enemy.name} fouls Mara's valves!`);
    }
    if (enemy.vuln > 0) enemy.vuln--;
    if (enemy.weak > 0) enemy.weak--;
  }
  checkCombatEnd(run, combat);
  if (combat.over) return events;

  combat.turn++;
  combat.block = 0;
  combat.energy = combat.maxEnergy;
  if (combat.weak > 0) combat.weak--;
  if (combat.vuln > 0) combat.vuln--;
  drawCards(run, combat, 5 + combat.drawBonus);
  return events;
}
