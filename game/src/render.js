// render.js — draws every screen as HTML: title, dive chart (map), battle,
// card rewards, shop, rest site, events and the run's end. Pure functions
// of game state; main.js owns the state and handles every click via
// data-action attributes, so this file never mutates anything.

import { cardStats, RELICS } from './cards.js';
import { intentLabel } from './enemies.js';
import { NODE_ICONS, NODE_NAMES, reachableNodes } from './map.js';
import { PRESSURE_MAX, BURST_DAMAGE } from './combat.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/** A health bar with the numbers printed inside it — readable at any size. */
export function hpBar(hp, maxHp, cls = '') {
  const pct = Math.max(0, Math.min(100, (hp / maxHp) * 100));
  return `<div class="hpbar ${cls}"><div class="hpfill" style="width:${pct}%"></div><span>${hp} / ${maxHp} HP</span></div>`;
}

/** One playable card face: cost orb, name, art glyph, type and rules text. */
export function cardFace(instance, opts = {}) {
  const s = cardStats(instance);
  const classes = ['card', `card-${s.type}`, `rarity-${s.rarity}`];
  if (opts.unplayable) classes.push('unplayable');
  if (opts.selected) classes.push('selected');
  if (opts.small) classes.push('card-small');
  return `<button class="${classes.join(' ')}" ${opts.action ? `data-action="${opts.action}" data-index="${opts.index}"` : ''} title="${esc(s.name)} — ${esc(s.text)}">
    <span class="card-cost">${s.cost}</span>
    <span class="card-name">${esc(s.name)}</span>
    <span class="card-art">${s.icon}</span>
    <span class="card-type">${s.type.toUpperCase()}${s.exhaust ? ' · EXHAUST' : ''}</span>
    <span class="card-text">${esc(s.text)}</span>
    ${opts.price !== undefined ? `<span class="card-price">🪙 ${opts.price}</span>` : ''}
  </button>`;
}

/** The always-visible run header: hull, gold, deck, relics, depth. */
export function topBar(state) {
  const { run } = state;
  const relics = run.relics.map((id) =>
    `<span class="relic" title="${esc(RELICS[id].name)} — ${esc(RELICS[id].text)}">${RELICS[id].icon}</span>`).join('');
  return `<header class="topbar">
    <div class="brand">⚙️ BRASS <span>&amp;</span> BRINE</div>
    <div class="captain">🤿 Captain Mara Voss</div>
    ${hpBar(run.hp, run.maxHp, 'top-hp')}
    <div class="stat" title="Gold">🪙 <b>${run.gold}</b></div>
    <div class="stat" title="Cards in deck">🃏 Deck <b>${run.deck.length}</b></div>
    <div class="stat" title="Depth">🌊 Floor <b>${run.floor + 1}/12</b></div>
    <div class="relic-bar" title="Relics">${relics || '<span class="no-relic">no relics yet</span>'}</div>
    <button class="icon-btn" data-action="mute" title="Sound on/off (M)">${state.muted ? '🔇' : '🔊'}</button>
    <button class="icon-btn" data-action="help" title="How to play">?</button>
  </header>`;
}

/** The signature gauge: ten riveted segments filling toward the burst. */
export function pressureGauge(combat) {
  const segs = Array.from({ length: PRESSURE_MAX }, (_, i) =>
    `<span class="pseg ${i < combat.pressure ? 'on' : ''} ${i >= 7 ? 'hot' : ''}"></span>`).join('');
  const danger = combat.pressure >= 7;
  return `<div class="pressure ${danger ? 'danger' : ''}">
    <span class="pressure-label">🌡️ PRESSURE</span>
    <span class="psegs">${segs}</span>
    <span class="pressure-num">${combat.pressure}/${PRESSURE_MAX}</span>
    <span class="pressure-note">${danger ? '⚠️ NEXT CARDS MAY BURST THE BOILER!' : `every card +1 · at ${PRESSURE_MAX} it BURSTS: ${BURST_DAMAGE} dmg to ALL enemies, 3 to you`}</span>
  </div>`;
}

/** Status chips under a combatant: Block, Strength, Vulnerable, Weak, Brine. */
function statusChips({ block = 0, str = 0, vuln = 0, weak = 0, brine = 0 }) {
  const chips = [];
  if (block > 0) chips.push(`<span class="chip chip-block">🛡️ ${block} Block</span>`);
  if (str > 0) chips.push(`<span class="chip chip-str">💪 ${str} Strength</span>`);
  if (vuln > 0) chips.push(`<span class="chip chip-vuln">💔 ${vuln} Vulnerable</span>`);
  if (weak > 0) chips.push(`<span class="chip chip-weak">🥀 ${weak} Weak</span>`);
  if (brine > 0) chips.push(`<span class="chip chip-brine">🧪 ${brine} Brine</span>`);
  return chips.length ? `<div class="chips">${chips.join('')}</div>` : '<div class="chips"></div>';
}

/** Mara's side of the arena: diving suit, hull HP, Block and statuses. */
function playerPanel(state) {
  const { run, combat } = state;
  return `<div class="fighter player ${state.flashPlayer ? 'flash' : ''}">
    <div class="fighter-name">🤿 CAPTAIN MARA</div>
    <div class="fighter-art player-art">🧑‍🚀</div>
    ${hpBar(run.hp, run.maxHp)}
    ${statusChips(combat)}
  </div>`;
}

/** One enemy: intent pill on top (what it WILL do), art, name, HP, statuses. */
function enemyPanel(state, enemy, index) {
  const intent = intentLabel(enemy);
  const dead = enemy.hp <= 0;
  const targeted = state.selectedCard !== null;
  return `<button class="fighter enemy ${dead ? 'dead' : ''} ${targeted && !dead ? 'targetable' : ''} ${enemy.tier === 'boss' ? 'boss' : ''}"
      data-action="enemy" data-index="${index}" ${dead ? 'disabled' : ''}>
    <span class="intent ${intent.cls}">${intent.icon} ${esc(intent.text)}</span>
    <span class="fighter-art">${dead ? '💀' : enemy.icon}</span>
    <span class="fighter-name">${esc(enemy.name)}${enemy.tier === 'elite' ? ' 💀 ELITE' : ''}</span>
    ${hpBar(Math.max(0, enemy.hp), enemy.maxHp)}
    ${statusChips(enemy)}
  </button>`;
}

/** Floating damage / heal numbers over the arena. */
function floaters(state) {
  return state.floaters.map((f, i) =>
    `<span class="floater ${f.cls}" style="left:${f.x}%;top:${f.y}%;animation-delay:${i * 90}ms">${esc(f.text)}</span>`).join('');
}

/** The battle screen — the cover shot: gauge, fighters, hand, End Turn. */
export function battleScreen(state) {
  const { combat } = state;
  const hand = combat.hand.map((instance, i) => {
    const s = cardStats(instance);
    return cardFace(instance, {
      action: 'card', index: i,
      unplayable: s.cost > combat.energy,
      selected: state.selectedCard === i,
    });
  }).join('');
  const hint = state.selectedCard !== null
    ? '🎯 Choose an enemy to strike — or click the card again to cancel.'
    : (combat.log[0] || 'Play cards, watch the gauge, then End Turn.');
  return `<main class="screen battle ${state.shake ? 'shake' : ''}">
    ${pressureGauge(combat)}
    <section class="arena">
      ${playerPanel(state)}
      <div class="versus">⚔️<span>TURN ${combat.turn}</span></div>
      <div class="enemies">${combat.enemies.map((e, i) => enemyPanel(state, e, i)).join('')}</div>
      ${floaters(state)}
    </section>
    <div class="battle-log">${esc(hint)}</div>
    <section class="hand-row">
      <div class="energy-orb" title="Energy"><b>${combat.energy}</b><span>/ ${combat.maxEnergy}<br>ENERGY</span></div>
      <div class="pile" title="Draw pile">🃏<b>${combat.drawPile.length}</b><span>DRAW</span></div>
      <div class="hand">${hand || '<div class="empty-hand">Hand empty — End Turn to draw again.</div>'}</div>
      <div class="pile" title="Discard pile">♻️<b>${combat.discardPile.length}</b><span>DISCARD</span></div>
      <button class="end-turn" data-action="end-turn">END<br>TURN ⏭️</button>
    </section>
  </main>`;
}

/** The dive chart: routes from the surface down to Admiral Maw. */
export function mapScreen(state) {
  const { map, currentNodeId } = state;
  const reachable = new Set(reachableNodes(map, currentNodeId).map((n) => n.id));
  const lines = map.nodes.flatMap((node) => node.next.map((id) => {
    const to = map.nodes.find((n) => n.id === id);
    const active = node.id === currentNodeId;
    return `<line x1="${node.x * 100}" y1="${5 + node.y * 90}" x2="${to.x * 100}" y2="${5 + to.y * 90}" class="route ${active ? 'route-active' : ''}"/>`;
  })).join('');
  const nodes = map.nodes.map((node) => {
    const cls = ['map-node', `node-${node.type}`];
    if (node.visited) cls.push('visited');
    if (node.id === currentNodeId) cls.push('current');
    if (reachable.has(node.id)) cls.push('reachable');
    return `<button class="${cls.join(' ')}" style="left:${node.x * 100}%;top:${5 + node.y * 90}%"
      data-action="node" data-id="${node.id}" ${reachable.has(node.id) ? '' : 'disabled'}
      title="${NODE_NAMES[node.type]} — floor ${node.floor + 1}">
      <span class="node-icon">${node.id === currentNodeId ? '🤿' : NODE_ICONS[node.type]}</span>
      <span class="node-label">${node.type === 'boss' ? 'ADMIRAL MAW' : NODE_NAMES[node.type]}</span>
    </button>`;
  }).join('');
  return `<main class="screen map-screen">
    <h2 class="screen-title">🗺️ THE DIVE CHART <span>— pick a glowing room; every route ends at Admiral Maw</span></h2>
    <div class="map-legend">⚔️ Battle &nbsp; 💀 Elite = relic &nbsp; 🔥 Rest &nbsp; 🛒 Shop &nbsp; ❓ Signal &nbsp; 🦑 Boss</div>
    <div class="map-board">
      <svg class="map-routes" viewBox="0 0 100 100" preserveAspectRatio="none">${lines}</svg>
      ${nodes}
      <div class="map-trench">🌑 THE TRENCH — ADMIRAL MAW AWAITS</div>
    </div>
  </main>`;
}

/** After a victory: gold, maybe a relic, and draft 1 of 3 cards (or skip). */
export function rewardScreen(state) {
  const r = state.reward;
  return `<main class="screen panel-screen">
    <h2 class="screen-title">🏆 ROOM CLEARED!</h2>
    <p class="panel-sub">Salvage: <b>🪙 +${r.gold} gold</b>${r.relic ? ` &nbsp;·&nbsp; Relic found: <b>${RELICS[r.relic].icon} ${esc(RELICS[r.relic].name)}</b> — ${esc(RELICS[r.relic].text)}` : ''}</p>
    <p class="panel-sub">Draft <b>one</b> card into your deck (${state.run.deck.length} cards), or skip to keep it lean:</p>
    <div class="choice-row">${r.cards.map((inst, i) => cardFace(inst, { action: 'reward-card', index: i })).join('')}</div>
    <button class="big-btn ghost" data-action="reward-skip">Skip — back to the chart 🗺️</button>
  </main>`;
}

/** The supply shop: cards, a relic, hull repairs and card removal. */
export function shopScreen(state) {
  const shop = state.shop;
  const items = shop.cards.map((item, i) => item.sold
    ? '<div class="sold-slot">SOLD</div>'
    : cardFace(item.instance, { action: 'shop-card', index: i, price: item.price, unplayable: state.run.gold < item.price })).join('');
  return `<main class="screen panel-screen">
    <h2 class="screen-title">🛒 SUPPLY SHOP <span>— a barnacled vending sub. You have 🪙 ${state.run.gold}</span></h2>
    <div class="choice-row">${items}
      <div class="shop-side">
        ${shop.relic && !shop.relicSold
          ? `<button class="shop-item" data-action="shop-relic" ${state.run.gold < shop.relicPrice ? 'disabled' : ''}>
               <span class="shop-item-icon">${RELICS[shop.relic].icon}</span>
               <b>${esc(RELICS[shop.relic].name)}</b><small>${esc(RELICS[shop.relic].text)}</small>
               <span class="card-price">🪙 ${shop.relicPrice}</span></button>`
          : '<div class="sold-slot">RELIC SOLD</div>'}
        <button class="shop-item" data-action="shop-heal" ${state.run.gold < 40 || state.run.hp >= state.run.maxHp ? 'disabled' : ''}>
          <span class="shop-item-icon">🩹</span><b>Hull Repair</b><small>Heal 18 HP</small><span class="card-price">🪙 40</span></button>
        <button class="shop-item" data-action="shop-remove" ${state.run.gold < 50 || state.run.deck.length <= 5 ? 'disabled' : ''}>
          <span class="shop-item-icon">✂️</span><b>Scrap a Card</b><small>Remove a random card from your deck</small><span class="card-price">🪙 50</span></button>
      </div>
    </div>
    ${state.message ? `<p class="panel-sub">${esc(state.message)}</p>` : ''}
    <button class="big-btn" data-action="leave">Leave shop 🗺️</button>
  </main>`;
}

/** Rest site: patch the hull or upgrade a card. One choice, then move on. */
export function restScreen(state) {
  const heal = Math.round(state.run.maxHp * 0.3);
  const options = state.restOptions.map((inst, i) => cardFace(inst, { action: 'rest-upgrade', index: i })).join('');
  return `<main class="screen panel-screen">
    <h2 class="screen-title">🔥 REST SITE <span>— a warm vent in the cold dark</span></h2>
    <p class="panel-sub">Choose one: mend the hull, or upgrade a card forever (bigger numbers, same cost).</p>
    <div class="choice-row">
      <button class="shop-item rest-heal" data-action="rest-heal">
        <span class="shop-item-icon">🛏️</span><b>Rest &amp; Repair</b><small>Heal ${heal} HP (30% of max)</small></button>
      <div class="rest-or">— or upgrade —</div>
      ${options || '<p class="panel-sub">Every card is already upgraded!</p>'}
    </div>
  </main>`;
}

/** A strange signal: a small story choice with real consequences. */
export function eventScreen(state) {
  const ev = state.eventData;
  return `<main class="screen panel-screen">
    <h2 class="screen-title">${ev.icon} ${esc(ev.title)}</h2>
    <p class="event-text">${esc(ev.text)}</p>
    <div class="event-choices">
      ${ev.choices.map((c, i) => `<button class="big-btn event-btn" data-action="event-choice" data-index="${i}">${esc(c.label)}</button>`).join('')}
    </div>
    ${state.message ? `<p class="panel-sub">${esc(state.message)}</p>` : ''}
  </main>`;
}

/** Title screen: the pitch, the signature mechanic, and the dive button. */
export function titleScreen(state) {
  return `<main class="screen title-screen">
    <div class="title-art">🦑 🤿 🦀</div>
    <h1 class="game-title">BRASS <span>&amp;</span> BRINE</h1>
    <p class="tagline">A roguelike deckbuilder dive. Captain Mara Voss, one brass submarine,<br>
    twelve floors of hostile deep — and a boiler that <b>bursts at 10 Pressure</b>.</p>
    <div class="how-row">
      <div class="how">🃏<b>Draft your deck</b><span>Win fights, pick 1 of 3 cards, grab relics from elites.</span></div>
      <div class="how">⚔️<b>Read intents</b><span>Every enemy shows its next move. Block, weaken, or race it.</span></div>
      <div class="how">🌡️<b>Ride the gauge</b><span>Every card +1 Pressure. Burst = 14 to ALL enemies, 3 to you. Vent to survive.</span></div>
      <div class="how">🗺️<b>Chart the dive</b><span>Branching rooms: battles, shops, rest sites… Admiral Maw waits below.</span></div>
    </div>
    <button class="big-btn dive-btn" data-action="start">🤿 BEGIN THE DIVE</button>
    <p class="controls-note">Mouse or keys 1–9 to play cards · E = End Turn · M = mute · seed in the address bar makes runs repeatable</p>
  </main>`;
}

/** Victory / defeat: run summary and a fresh dive. */
export function endScreen(state) {
  const won = state.screen === 'victory';
  const { run } = state;
  return `<main class="screen panel-screen end-screen">
    <div class="title-art">${won ? '🏆🦑💥' : '💀🌊🫧'}</div>
    <h2 class="screen-title huge">${won ? 'ADMIRAL MAW IS SUNK!' : 'THE DEEP KEEPS MARA'}</h2>
    <p class="panel-sub">${won
      ? 'The trench goes quiet. Mara surfaces with a hold full of brass and brine — run complete!'
      : `The hull gives way on floor ${run.floor + 1}. The deck, the relics, the gold — all claimed by the deep.`}</p>
    <div class="run-stats">
      <span>🌊 Floor reached <b>${run.floor + 1}/12</b></span>
      <span>🃏 Deck <b>${run.deck.length} cards</b></span>
      <span>✨ Relics <b>${run.relics.length}</b></span>
      <span>🪙 Gold <b>${run.gold}</b></span>
      <span>⚔️ Battles won <b>${run.battlesWon}</b></span>
    </div>
    <button class="big-btn dive-btn" data-action="restart">🤿 DIVE AGAIN (new run)</button>
  </main>`;
}

/** How-to-play overlay, toggled from the header. */
export function helpOverlay(state) {
  if (!state.showHelp) return '';
  return `<div class="overlay" data-action="help">
    <div class="help-box">
      <h3>🤿 How to play BRASS &amp; BRINE</h3>
      <ul>
        <li><b>Goal:</b> dive 12 floors and sink <b>🦑 Admiral Maw</b>. HP carries between rooms; death ends the run.</li>
        <li><b>Combat:</b> 3 Energy and 5 cards each turn. Click a card; attack cards then ask for a target enemy.</li>
        <li><b>Intents:</b> the pill above each enemy is its next move — ⚔️ attack, 🛡️ block, ⬆️ buff, 🌀 debuff.</li>
        <li><b>🌡️ Pressure:</b> every card played adds 1. At 10 the boiler bursts: 14 damage to ALL enemies, 3 to Mara, gauge resets. Vent cards and Pressure-scaling attacks let you steer it.</li>
        <li><b>Statuses:</b> 🛡️ Block absorbs damage · 💔 Vulnerable = +50% damage taken · 🥀 Weak = −2 damage dealt · 🧪 Brine = poison each turn · 💪 Strength = +damage.</li>
        <li><b>Deckbuilding:</b> draft 1 of 3 cards after wins, relics from 💀 elites, gold for the 🛒 shop, 🔥 rest to heal or upgrade.</li>
        <li><b>Keys:</b> 1–9 play a card, E ends the turn, M mutes.</li>
      </ul>
      <button class="big-btn" data-action="help">Back to the dive</button>
    </div>
  </div>`;
}

/** Assemble the whole page for the current screen. */
export function renderApp(state) {
  let body = '';
  if (state.screen === 'title') body = titleScreen(state);
  else if (state.screen === 'map') body = mapScreen(state);
  else if (state.screen === 'battle') body = battleScreen(state);
  else if (state.screen === 'reward') body = rewardScreen(state);
  else if (state.screen === 'shop') body = shopScreen(state);
  else if (state.screen === 'rest') body = restScreen(state);
  else if (state.screen === 'event') body = eventScreen(state);
  else body = endScreen(state);
  return `${state.screen === 'title' ? '' : topBar(state)}${body}${helpOverlay(state)}`;
}
