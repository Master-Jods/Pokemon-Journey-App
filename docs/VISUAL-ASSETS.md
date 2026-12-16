# White Christmas visual assets

| Files | Source | License and usage |
| --- | --- | --- |
| `crown/public/white-village.webp`, `main-system/src/frontend/imports/white-village.jpg` | Original Christmas Crown daylight illustration, generated for the redesign | Project-generated image used for illustrated banners and the Trainer entry |
| `crown/public/shop-attendant.webp` | Original Christmas Crown PokéMart illustration from the prior implementation | Project-generated shop artwork |
| `crown/public/models/winter-trainer.glb` | [KayKit Adventurers Character Pack 1.0](https://github.com/KayKit-Game-Assets/KayKit-Character-Pack-Adventures-1.0), Rogue Hooded | [CC0 license](https://github.com/KayKit-Game-Assets/KayKit-Character-Pack-Adventures-1.0/blob/main/addons/kaykit_character_pack_adventures/LICENSE.txt). Retained legacy asset. |
| `crown/public/models/winter-ranger.glb` | [Quaternius RPG Characters](https://quaternius.com/packs/rpgcharacters.html), Ranger | CC0. Bundled locomotion supplies donor animations for the active avatar. |
| `winter-adventurer.glb` | [Pixiv VRoid Studio base, pinned mirror](https://github.com/GY19A/jev-stage/blob/14168affb0c187441c0fe5fe3e67fbaaa4b6d2cb/static/vrm/anime_girl.vrm) | Embedded CC0 metadata. Texture resizing plus original animated scarf and retargeted locomotion at runtime. |
| Scots pine, spruce, boulder, cottage and chalet GLBs | [Tevy asset library](https://tevy.dev/docs) | CC0. Compressed GLBs with two levels of detail for vegetation. |
| `snow-*.webp` | [Poly Haven Snow 02 by Rob Tuytel](https://polyhaven.com/a/snow_02) | CC0 diffuse, GL normal and roughness textures. |
| `crown/public/illustrated-region.webp` | Original generated illustration based on the supplied layout and terrain reference | Atlas artwork with gameplay coordinates projected onto the illustration. |
| Cottage, tree, lantern, snow, rock, décor, and reindeer GLBs and `models/Textures/colormap.png` | [Kenney Holiday Kit](https://kenney.nl/assets/holiday-kit), downloaded from [Kenney’s OpenGameArt upload](https://opengameart.org/content/holiday-kit) | CC0. Modular pieces form cottages, paths, evergreen scenery, and props. |
| `dragon`, `tree`, `water-beast`, `pig`, `penguin`, `deer`, `yeti`, and `ghost` GLBs | Quaternius, Cute Animated Monsters, from [codepawl’s GLB distribution](https://huggingface.co/datasets/codepawl/quaternius-glb) | CC0. The source character names are YellowDragon, Tree, Cthulhu, Pig, Penguin, Deer, Yeti, and Ghost. These are clearly documented visual stand-ins for the existing encounter species. Species, population, targeting, and capture outcomes continue to come from the game server. |
| `crown/public/portraits/*.webp` | In-project Three.js renders of the same Quaternius GLBs | CC0 source models rendered into palette-consistent card art |
| Terrain, mountain ridges, capture particles, and camera shaders | Crown implementation in `crown/public/course.js` | Project-authored geometry and effects |

See the [versioned asset manifest](../design-references/assets/asset-manifest.json) for download URLs.

| Additional asset | Provenance | Usage |
| --- | --- | --- |
| `winter-field-trainer.glb` | [Pixiv VRoid AvatarSample_C conditions](https://vroid.pixiv.help/hc/en-us/articles/4402394424089) | Published VRoid sample terms. Recolored hair and apparel textures, with original cap and scarf added at runtime. |
| `trainer-field-pack.glb` | [Tevy Canvas Backpack and Bedroll](https://tevy.dev/models/canvas-backpack-bedroll) | CC0, publisher v1 LOD1. Scaled and attached to the trainer rig. |

## Pokémon sightings API availability

The six initially audited sightings returned self-contained GLB 2 files with meshes, embedded textures, and browser CORS headers from the [Pokémon 3D API asset revision](https://github.com/Pokemon-3D-api/assets/tree/429de1288cea0d43f5b4f56305d2276e94239d65/models/opt/regular). Chrome on the local Mac subsequently loaded and rendered those six models through the Exploration asset loader in WebGL. The live event accepted all 75 model records and published an active Ninetales sighting during the smoke test.

| Pokémon | API filename | Animation clips |
| --- | --- | --- |
| Dragonite | `149.glb` | Idle, walk, run, attack, and additional clips |
| Lapras | `131.glb` | None |
| Delibird | `225.glb` | None |
| Charizard | `6.glb` | Dizzy clip |
| Umbreon | `197.glb` | One clip with an unspecified action |
| Chandelure | `609.glb` | None |

The [source credits](https://github.com/Pokemon-3D-api/assets#-license--credits) identify Nintendo, Creatures, and Game Freak as the owners of the models. Crown references the pinned API URLs directly using the event owner’s prototype-acknowledged convention. The repository contains URL and checksum metadata for 75 species. The source credits describe ownership, and prototype acknowledgment records the project’s usage decision.

Crown accepts direct HTTPS GLB URLs in the model registry's `path` field. The URL needs to allow browser CORS and serve the registered bytes without redirects. The server verifies the GLB and declared clips at startup, and Exploration uses the same URL. Prototype-acknowledged URLs enter the sighting pool after the server validates the model bytes. Record source terms, byte length, Git blob checksum, and any browser results when adding a model.

The full-roster Chrome WebGL check on the local Mac rendered 75 out of 75 models through the normalized Exploration character loader. Each drew visible pixels with a loaded color texture and nonzero model height. Thirteen source models contain animation clips, and five have clips mapped to gameplay states. This check does not grade artistic quality or per-species facing.

PokéSocial sighting artwork links to the [pinned PokeAPI artwork collection](https://github.com/PokeAPI/sprites/tree/d7b009d97244ac1454f6ef44ed808ad5b9f8edab/sprites/pokemon/other/official-artwork). UI collection cards use its standard sprites. Live Exploration continues to load the separate 3D models.
