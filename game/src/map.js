// map.js — the dive chart: a branching grid of rooms from the surface
// (floor 0) down to Admiral Maw (the boss, last floor). The player may only
// travel along the drawn routes, so every run is a route-planning choice:
// elites pay relics, shops and rest sites keep the hull together.

export const FLOORS = 12; // floors 0..11, floor 11 is the boss
export const NODE_ICONS = { battle: '⚔️', elite: '💀', rest: '🔥', shop: '🛒', event: '❓', boss: '🦑' };
export const NODE_NAMES = { battle: 'Battle', elite: 'Elite', rest: 'Rest Site', shop: 'Supply Shop', event: 'Strange Signal', boss: 'ADMIRAL MAW' };

/** Pick a room type for a floor, keeping early floors gentle and late ones rich. */
function rollNodeType(floor, rng) {
  if (floor === 0) return 'battle';
  if (floor === FLOORS - 2) return rng() < 0.5 ? 'rest' : 'shop'; // breather before the boss
  const roll = rng();
  if (floor >= 3 && roll < 0.16) return 'elite';
  if (roll < 0.30) return 'event';
  if (roll < 0.42) return 'shop';
  if (roll < 0.54) return 'rest';
  return 'battle';
}

/**
 * Build the whole chart. Nodes carry x/y in 0..1 space for rendering and a
 * `next` list of node ids on the following floor they connect to.
 */
export function generateMap(rng) {
  const nodes = [];
  const byFloor = [];
  for (let floor = 0; floor < FLOORS; floor++) {
    const row = [];
    const count = floor === FLOORS - 1 ? 1 : 3 + Math.floor(rng() * 2); // 3-4 rooms per floor
    for (let i = 0; i < count; i++) {
      const node = {
        id: `f${floor}n${i}`, floor, index: i,
        type: floor === FLOORS - 1 ? 'boss' : rollNodeType(floor, rng),
        x: count === 1 ? 0.5 : 0.12 + (0.76 * i) / (count - 1) + (rng() - 0.5) * 0.05,
        y: floor / (FLOORS - 1), // 0 = surface (top), 1 = trench (bottom)
        next: [], visited: false,
      };
      row.push(node); nodes.push(node);
    }
    byFloor.push(row);
  }
  // Connect each node to the 1-2 nearest nodes on the next floor, then make
  // sure every node on the next floor has at least one route leading to it.
  for (let floor = 0; floor < FLOORS - 1; floor++) {
    const here = byFloor[floor], below = byFloor[floor + 1];
    for (const node of here) {
      const sorted = [...below].sort((a, b) => Math.abs(a.x - node.x) - Math.abs(b.x - node.x));
      node.next.push(sorted[0].id);
      if (sorted[1] && rng() < 0.55) node.next.push(sorted[1].id);
    }
    for (const target of below) {
      if (!here.some((n) => n.next.includes(target.id))) {
        const nearest = [...here].sort((a, b) => Math.abs(a.x - target.x) - Math.abs(b.x - target.x))[0];
        nearest.next.push(target.id);
      }
    }
  }
  return { nodes, byFloor };
}

export function nodeById(map, id) { return map.nodes.find((n) => n.id === id); }

/** Nodes the player may travel to right now. */
export function reachableNodes(map, currentId) {
  if (!currentId) return map.byFloor[0];
  return nodeById(map, currentId).next.map((id) => nodeById(map, id));
}
