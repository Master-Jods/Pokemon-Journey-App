// National Dex IDs. The Crown tier adds 15 event picks to the 10 core pseudo-legendaries.
export const crownPseudoSightingIds = Object.freeze([
  149, 248, 373, 376, 445, 635, 706, 784, 887, 998,
  59, 130, 143, 230, 350, 462, 464, 468, 567, 612, 637, 715, 901, 983, 1018,
])

export const crownRegularSightingIds = Object.freeze([
  3, 6, 9, 26, 28, 31, 34, 38, 45, 51,
  55, 62, 65, 68, 71, 73, 76, 78, 80, 457,
  87, 91, 94, 97, 101, 103, 105, 110, 115, 121,
  124, 127, 128, 131, 134, 135, 136, 142, 154, 157,
  160, 181, 196, 197, 225, 365, 460, 473, 478, 609,
])

const pseudoSightingIds = new Set(crownPseudoSightingIds)
export const isCrownPseudoSighting = speciesId => pseudoSightingIds.has(Number(speciesId))
