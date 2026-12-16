export const ARENA_TEAM_SIZE = 3

export const captureOdds = {
  Common: { pokeball:85, greatball:95, ultraball:100 },
  Uncommon: { pokeball:65, greatball:85, ultraball:95 },
  Rare: { pokeball:40, greatball:65, ultraball:85 },
  'Very rare': { pokeball:25, greatball:45, ultraball:70 },
  'Pseudo-legendary': { pokeball:10, greatball:25, ultraball:50 },
}

export const rarityWeights = {
  Common:45, Uncommon:30, Rare:18, 'Very rare':6, 'Pseudo-legendary':1,
}
