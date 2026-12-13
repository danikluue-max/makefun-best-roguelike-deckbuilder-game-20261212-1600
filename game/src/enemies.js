// enemies.js — the crew of the deep: normal foes, elites and the boss.
// Each enemy cycles through a move pattern; the NEXT move is always shown
// to the player as an intent, so every turn is a planning puzzle.
// Move kinds: attack (dmg, optional hits), defend (block), buff (strength),
// debuff (weak/vuln on the player), summon-free by design.

export const ENEMIES = {
  crab:    { name: 'Rivet Crab',      icon: '🦀', hp: 19, tier: 'normal',
             moves: [{ kind: 'attack', dmg: 6 }, { kind: 'defend', block: 8 }, { kind: 'attack', dmg: 9 }] },
  eel:     { name: 'Rust Eel',        icon: '🐍', hp: 26, tier: 'normal',
             moves: [{ kind: 'attack', dmg: 4, hits: 2 }, { kind: 'debuff', weak: 1 }, { kind: 'attack', dmg: 8 }] },
  puffer:  { name: 'Mine Puffer',     icon: '🐡', hp: 20, tier: 'normal',
             moves: [{ kind: 'defend', block: 10 }, { kind: 'attack', dmg: 11 }, { kind: 'buff', str: 2 }] },
  jelly:   { name: 'Glass Jelly',     icon: '🪼', hp: 22, tier: 'normal',
             moves: [{ kind: 'debuff', vuln: 1 }, { kind: 'attack', dmg: 7 }, { kind: 'attack', dmg: 5, hits: 2 }] },
  turret:  { name: 'Coral Turret',    icon: '🪸', hp: 30, tier: 'normal',
             moves: [{ kind: 'attack', dmg: 8 }, { kind: 'attack', dmg: 8 }, { kind: 'defend', block: 12 }] },
  shark:   { name: 'Wreck Shark',     icon: '🦈', hp: 36, tier: 'normal',
             moves: [{ kind: 'attack', dmg: 10 }, { kind: 'debuff', weak: 1 }, { kind: 'attack', dmg: 7, hits: 2 }] },
  octo:    { name: 'Valve Octopus',   icon: '🐙', hp: 34, tier: 'normal',
             moves: [{ kind: 'buff', str: 2 }, { kind: 'attack', dmg: 6, hits: 2 }, { kind: 'defend', block: 9 }] },
  hermit:  { name: 'Boiler Hermit',   icon: '🐚', hp: 42, tier: 'elite',
             moves: [{ kind: 'defend', block: 14 }, { kind: 'attack', dmg: 14 }, { kind: 'buff', str: 3 }, { kind: 'attack', dmg: 9, hits: 2 }] },
  diver:   { name: 'Drowned Diver',   icon: '🤿', hp: 50, tier: 'elite',
             moves: [{ kind: 'attack', dmg: 10 }, { kind: 'debuff', vuln: 2 }, { kind: 'attack', dmg: 6, hits: 3 }, { kind: 'defend', block: 12 }] },
  maw:     { name: 'ADMIRAL MAW',     icon: '🦑', hp: 132, tier: 'boss',
             moves: [{ kind: 'attack', dmg: 13 }, { kind: 'buff', str: 2 }, { kind: 'attack', dmg: 8, hits: 2 },
                     { kind: 'debuff', weak: 1, vuln: 1 }, { kind: 'attack', dmg: 18 }, { kind: 'defend', block: 18 }] },
};

export const NORMAL_POOL = Object.keys(ENEMIES).filter((id) => ENEMIES[id].tier === 'normal');
export const ELITE_POOL = Object.keys(ENEMIES).filter((id) => ENEMIES[id].tier === 'elite');

/** A fresh combat instance of an enemy, scaled a little by depth (floor). */
export function spawnEnemy(id, floor, rng) {
  const base = ENEMIES[id];
  const hp = Math.round(base.hp * (1 + floor * 0.03) + rng() * 6);
  return {
    id, name: base.name, icon: base.icon, tier: base.tier,
    hp, maxHp: hp, block: 0, str: 0, vuln: 0, weak: 0, brine: 0,
    moveIndex: Math.floor(rng() * base.moves.length),
    moves: base.moves,
  };
}

/** The move this enemy will make when the player ends the turn. */
export function currentIntent(enemy) {
  return enemy.moves[enemy.moveIndex % enemy.moves.length];
}

/** Short label + icon for an intent, e.g. "⚔ 12×2" or "🛡 Defend". */
export function intentLabel(enemy) {
  const m = currentIntent(enemy);
  if (m.kind === 'attack') {
    const each = Math.max(0, m.dmg + enemy.str - (enemy.weak > 0 ? 2 : 0));
    return { icon: '⚔️', text: m.hits ? `${each}×${m.hits}` : `${each}`, cls: 'intent-attack' };
  }
  if (m.kind === 'defend') return { icon: '🛡️', text: `Block ${m.block}`, cls: 'intent-defend' };
  if (m.kind === 'buff') return { icon: '⬆️', text: `+${m.str} Strength`, cls: 'intent-buff' };
  const bits = [];
  if (m.weak) bits.push(`${m.weak} Weak`);
  if (m.vuln) bits.push(`${m.vuln} Vuln`);
  return { icon: '🌀', text: bits.join(' · '), cls: 'intent-debuff' };
}
