// cards.js — every card Captain Mara can draft, plus the relic catalogue.
// A card is plain data; combat.js interprets the effect fields:
//   dmg/hits/aoe  attack damage      block   shield this turn
//   draw/energy   card & energy gain vent    lower Pressure
//   vuln/weak/brine  enemy statuses  str     permanent Strength (power)
//   perPressure   bonus damage per point of Pressure when played
//   exhaust       leaves the fight after one use

export const CARDS = {
  rivet:      { name: 'Rivet Shot',     cost: 1, type: 'attack', icon: '🔩', rarity: 'starter', dmg: 7,  text: 'Deal 7 damage.' },
  brace:      { name: 'Brace Hull',     cost: 1, type: 'skill',  icon: '🛡️', rarity: 'starter', block: 6, text: 'Gain 6 Block.' },
  harpoon:    { name: 'Harpoon Line',   cost: 1, type: 'attack', icon: '🪝', rarity: 'starter', dmg: 4, vuln: 2, text: 'Deal 4. Apply 2 Vulnerable.' },
  wrench:     { name: 'Pipe Wrench',    cost: 0, type: 'attack', icon: '🔧', rarity: 'common', dmg: 3, vent: 2, text: 'Deal 3. Vent 2 Pressure.' },
  steamjet:   { name: 'Steam Jet',      cost: 1, type: 'attack', icon: '💨', rarity: 'common', dmg: 5, perPressure: 1, text: 'Deal 5 + 1 per Pressure.' },
  bulkhead:   { name: 'Bulkhead',       cost: 2, type: 'skill',  icon: '🚪', rarity: 'common', block: 11, text: 'Gain 11 Block.' },
  brinebomb:  { name: 'Brine Bomb',     cost: 1, type: 'attack', icon: '🧪', rarity: 'common', dmg: 3, brine: 4, text: 'Deal 3. Apply 4 Brine (poison).' },
  oilskin:    { name: 'Oilskin Coat',   cost: 1, type: 'skill',  icon: '🧥', rarity: 'common', block: 4, draw: 1, text: 'Gain 4 Block. Draw 1.' },
  ballast:    { name: 'Drop Ballast',   cost: 1, type: 'skill',  icon: '⚓', rarity: 'common', block: 6, vent: 3, text: 'Gain 6 Block. Vent 3 Pressure.' },
  torpedo:    { name: 'Torpedo',        cost: 2, type: 'attack', icon: '🚀', rarity: 'uncommon', dmg: 14, text: 'Deal 14 damage.' },
  broadside:  { name: 'Broadside',      cost: 2, type: 'attack', icon: '💥', rarity: 'uncommon', dmg: 8, aoe: true, text: 'Deal 8 to ALL enemies.' },
  doubletap:  { name: 'Double Tap',     cost: 1, type: 'attack', icon: '🎯', rarity: 'uncommon', dmg: 4, hits: 2, text: 'Deal 4 damage twice.' },
  overclock:  { name: 'Overclock',      cost: 0, type: 'skill',  icon: '⚙️', rarity: 'uncommon', energy: 1, draw: 1, exhaust: true, text: 'Gain 1 Energy. Draw 1. Exhaust.' },
  sonar:      { name: 'Sonar Ping',     cost: 0, type: 'skill',  icon: '📡', rarity: 'uncommon', draw: 2, exhaust: true, text: 'Draw 2 cards. Exhaust.' },
  tar:        { name: 'Tar Slick',      cost: 1, type: 'skill',  icon: '🛢️', rarity: 'uncommon', weak: 2, aoe: true, text: 'ALL enemies gain 2 Weak.' },
  caulk:      { name: 'Caulk & Mend',   cost: 1, type: 'skill',  icon: '🩹', rarity: 'uncommon', heal: 4, exhaust: true, text: 'Heal 4 HP. Exhaust.' },
  boiler:     { name: 'Boiler Heart',   cost: 1, type: 'power',  icon: '🔥', rarity: 'uncommon', str: 2, text: 'Power: gain 2 Strength.' },
  periscope:  { name: 'Periscope',      cost: 1, type: 'power',  icon: '🔭', rarity: 'uncommon', drawPower: 1, text: 'Power: draw 1 extra card each turn.' },
  pressurevalve:{ name: 'Pressure Valve',cost: 1, type: 'skill', icon: '🎛️', rarity: 'uncommon', ventAll: true, blockPerVent: 2, text: 'Vent ALL Pressure. Gain 2 Block per point vented.' },
  depthcharge:{ name: 'Depth Charge',   cost: 2, type: 'attack', icon: '🧨', rarity: 'rare', dmg: 10, aoe: true, brine: 3, text: 'Deal 10 to ALL. Apply 3 Brine to ALL.' },
  kraken:     { name: 'Kraken Bait',    cost: 2, type: 'attack', icon: '🦑', rarity: 'rare', dmg: 9, hits: 3, text: 'Deal 9 damage three times.' },
  redline:    { name: 'Redline',        cost: 1, type: 'attack', icon: '🌡️', rarity: 'rare', dmg: 6, perPressure: 2, text: 'Deal 6 + 2 per Pressure.' },
  ironlung:   { name: 'Iron Lung',      cost: 2, type: 'power',  icon: '🫁', rarity: 'rare', str: 3, block: 6, text: 'Power: gain 3 Strength and 6 Block.' },
  maelstrom:  { name: 'Maelstrom',      cost: 3, type: 'attack', icon: '🌀', rarity: 'rare', dmg: 16, aoe: true, draw: 2, text: 'Deal 16 to ALL. Draw 2.' },
  spareair:   { name: 'Spare Air Tank', cost: 0, type: 'skill',  icon: '🫧', rarity: 'common', energy: 1, exhaust: true, text: 'Gain 1 Energy. Exhaust.' },
  netgun:     { name: 'Net Gun',        cost: 1, type: 'skill',  icon: '🥅', rarity: 'common', weak: 2, vuln: 1, text: 'Apply 2 Weak and 1 Vulnerable.' },
  anchorfall: { name: 'Anchor Fall',    cost: 2, type: 'attack', icon: '⚓', rarity: 'uncommon', dmg: 11, weak: 1, text: 'Deal 11. Apply 1 Weak.' },
  brassknuckles:{ name: 'Brass Knuckles',cost: 1, type: 'attack',icon: '🥊', rarity: 'common', dmg: 7, text: 'Deal 7 damage.' },
};

export const STARTER_DECK = ['rivet', 'rivet', 'rivet', 'rivet', 'brace', 'brace', 'brace', 'brace', 'harpoon', 'wrench'];
export const DRAFT_POOL = Object.keys(CARDS).filter((id) => CARDS[id].rarity !== 'starter');

/** The numbers a card actually uses, after an upgrade (+) is applied. */
export function cardStats(instance) {
  const base = CARDS[instance.id];
  if (!instance.up) return { ...base, id: instance.id, up: false };
  const s = { ...base, id: instance.id, up: true, name: base.name + '+' };
  if (s.dmg) s.dmg += 3;
  if (s.block) s.block += 3;
  if (s.heal) s.heal += 3;
  if (s.brine) s.brine += 2;
  if (s.vuln) s.vuln += 1;
  if (s.weak) s.weak += 1;
  if (s.str) s.str += 1;
  if (s.draw && !s.drawPower) s.draw += 1;
  s.text = describeCard(s);
  return s;
}

/** Rebuild a card's rules text from its numbers (used after upgrading). */
export function describeCard(s) {
  const parts = [];
  if (s.dmg) parts.push(`Deal ${s.dmg}${s.hits ? ` ×${s.hits}` : ''}${s.aoe ? ' to ALL' : ''}${s.perPressure ? ` + ${s.perPressure} per Pressure` : ''}.`);
  if (s.block) parts.push(`Gain ${s.block} Block.`);
  if (s.vuln) parts.push(`Apply ${s.vuln} Vulnerable.`);
  if (s.weak) parts.push(`Apply ${s.weak} Weak.`);
  if (s.brine) parts.push(`Apply ${s.brine} Brine.`);
  if (s.draw) parts.push(`Draw ${s.draw}.`);
  if (s.energy) parts.push(`Gain ${s.energy} Energy.`);
  if (s.heal) parts.push(`Heal ${s.heal} HP.`);
  if (s.vent) parts.push(`Vent ${s.vent} Pressure.`);
  if (s.ventAll) parts.push('Vent ALL Pressure for Block.');
  if (s.str) parts.push(`Gain ${s.str} Strength.`);
  if (s.drawPower) parts.push('Draw 1 extra each turn.');
  if (s.exhaust) parts.push('Exhaust.');
  return parts.join(' ');
}

export const RELICS = {
  gauge:    { name: 'Cracked Gauge',  icon: '🎛️', text: 'Pressure bursts deal +6 damage.' },
  kettle:   { name: 'Captain’s Kettle', icon: '🫖', text: 'Heal 4 HP after every battle.' },
  plating:  { name: 'Riveted Plating', icon: '🛡️', text: 'Start each battle with 8 Block.' },
  compass:  { name: 'Salt Compass',   icon: '🧭', text: 'Gain 25% more gold.' },
  lanternfish:{ name: 'Pocket Angler', icon: '🐠', text: 'Draw 1 extra card on turn 1.' },
  coil:     { name: 'Dynamo Coil',    icon: '🔋', text: 'Gain 1 extra Energy on turn 1.' },
  heart:    { name: 'Brass Heart',    icon: '💛', text: '+12 Max HP, heal 12.' },
  gloves:   { name: 'Diver’s Gloves', icon: '🧤', text: 'Start each battle with 1 Strength.' },
  bell:     { name: 'Sunken Bell',    icon: '🔔', text: 'Enemies start with 1 Vulnerable.' },
  anchor:   { name: 'Lucky Anchor',   icon: '⚓', text: 'Start each battle at 3 Pressure.' },
};
