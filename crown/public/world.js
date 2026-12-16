export const places = [
  { id: 'village', name: 'Christmas Village', x: 21, y: 72, weather: 'Light snow', species: 'Pikachu', dex: 25, type: 'Electric', color: '#fbc85d' },
  { id: 'woods', name: 'Frostwood Forest', x: 40, y: 55, weather: 'Snow flurries', species: 'Snover', dex: 459, type: 'Grass / Ice', color: '#8fe3ba' },
  { id: 'lake', name: 'Frozen Lake', x: 64, y: 73, weather: 'Clear and cold', species: 'Lapras', dex: 131, type: 'Water / Ice', color: '#70d9ff' },
  { id: 'glacier', name: 'Glacier Mountain', x: 55, y: 22, weather: 'Heavy snow', species: 'Swinub', dex: 220, type: 'Ice / Ground', color: '#bae4ff' },
  { id: 'workshop', name: 'Delibird Workshop', x: 19, y: 35, weather: 'Snow flurries', species: 'Delibird', dex: 225, type: 'Ice / Flying', color: '#ff8796' },
  { id: 'sanctuary', name: 'North Pole Sanctuary', x: 82, y: 20, weather: 'Heavy snow', species: 'Alolan Vulpix', dex: 10103, type: 'Ice', color: '#d1e5ff' },
  { id: 'cavern', name: 'Snowfall Cavern', x: 77, y: 48, weather: 'Sheltered', species: 'Snorunt', dex: 361, type: 'Ice', color: '#d1c1ff' },
  { id: 'meadow', name: 'Starlight Meadow', x: 39, y: 86, weather: 'Clear and cold', species: 'Stantler', dex: 234, type: 'Normal', color: '#ffd4a1' },
]
export const routes = [
  ['village', 'woods', 2], ['village', 'workshop', 2], ['village', 'meadow', 1],
  ['woods', 'workshop', 2], ['woods', 'glacier', 3], ['woods', 'lake', 2],
  ['meadow', 'lake', 2], ['glacier', 'sanctuary', 3], ['glacier', 'cavern', 2],
  ['lake', 'cavern', 2], ['cavern', 'sanctuary', 2],
]
export const placeById = Object.fromEntries(places.map(place => [place.id, place]))
export function findRoute(start, target) {
  if (!placeById[start] || !placeById[target]) return null
  const unvisited = new Set(places.map(p => p.id))
  const best = new Map([[start, { cost: 0, path: [start] }]])
  while (unvisited.size) {
    const current = [...unvisited].sort((a, b) => (best.get(a)?.cost ?? Infinity) - (best.get(b)?.cost ?? Infinity))[0]
    const entry = best.get(current)
    if (!entry || current === target) return entry ?? null
    unvisited.delete(current)
    for (const [a, b, weight] of routes) {
      const next = a === current ? b : b === current ? a : null
      if (!unvisited.has(next)) continue
      const cost = entry.cost + weight + Number(placeById[next].weather === 'Heavy snow')
      if (cost < (best.get(next)?.cost ?? Infinity)) best.set(next, { cost, path: [...entry.path, next] })
    }
  }
  return null
}
