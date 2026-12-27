export const games = [
  { id: 'kites', title: 'Kites', min: 2, max: 6 },
  { id: 'red-moon', title: 'Red Moon', min: 2, max: 4 },
  { id: 'night-ferry', title: 'Night Ferry', min: 5, max: 8 },
];

export const starter = `function invoke(input) {
  const n = Number(input);
  return obj.get("games")
    .filter(g => g.min <= n && n <= g.max)
    .map(g => g.id);
}`;
export const skip = starter.replace('n <= g.max)', 'n <= g.max\n      && g.title !== obj.get("lastPlayed"))');
export const extra = starter.replace('n <= g.max', 'n + 1 <= g.max');
export const rules = ['fits', 'roomForOneMore'] as const;
export type Rule = typeof rules[number];

export function sample(players: number, source: string, last: string) {
  return games.filter(g => g.min <= players && players + Number(source === extra) <= g.max
    && (source !== skip || g.title !== last)).map(g => g.id);
}

export function valid(ids: unknown): ids is string[] {
  return Array.isArray(ids) && ids.length <= games.length && new Set(ids).size === ids.length
    && ids.every(id => games.some(game => id === game.id));
}
