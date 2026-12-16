# Exploration overhaul review

Frozen Lake is the vertical slice. Christmas Village and Frostwood Forest are included in the playable approach. The other routes remain available with shared terrain and lighting changes. They have not been given the same level of individual environment design.

The scene uses a rigged VRoid character with modeled eyes, hair, fingers and runtime retargeted skeletal motion. It uses original scarf geometry with travel-driven deformation, compressed Scots pine and Norway spruce instances, textured winter architecture and boulders, and Poly Haven snow maps. The irregular lake surface shares the shoreline and elevation functions with the collision simulation. Frost, ice cracks, lighting, fog and a sky shader define the lake atmosphere. Low, medium and high graphics settings alter rendering only.

PokéSocial reports still require exploration at the private discovery point. The server chooses a separate nearby spawn after discovery and checks region, terrain height, player separation and solid scenery. The capture, expiry and competing first claim are authoritative. The HUD uses both the player-centered minimap and the world atlas with the same world-to-illustration projection.

## Acceptance evidence and gaps

| Rubric | Observed evidence and remaining gap |
| --- | --- |
| Human character, 15 | Front and rear screenshots show facial features, hair, hands and outfit details. The source outfit is a stock VRoid design with a custom scarf. A tailored winter coat, boots and backpack are still missing. |
| Character animation, 15 | Runtime retargeting and crossfades cover walking and running. Sprint reuses the run cycle at another rate. Jump, fall, landing, throw and celebration use shorter authored skeletal tracks. Weight transfer and foot locking still need improvement. |
| Terrain and environment, 20 | The lake has an irregular shoreline, terrain relief, textured snow, ice cracks, pine stands and a shoreline chalet. Bridge and minor props are still stylized. Far ridges and vegetation placement are simpler than the reference. |
| Lighting and atmosphere, 15 | Warm landmarks, cold fill, weather, sky gradient and directional shadows are visible in the live scene. The renderer has no dedicated SSR, AO or bloom passes. |
| Pokémon, 10 | The complete live flow works with an animated water-beast visual for Lapras. The existing rights audit found no grant to redistribute the authentic Among-the-Shadows models. A species-accurate, licensed GLB with native idle, movement, and reaction clips remains required. Obtain the asset-specific rights grant or commission a licensable approved replacement before bundling it. |
| Camera and immersion, 10 | Tested free orbit, zoom, camera-relative navigation, aiming and server-triggered reveal. The simple boom collision and cinematic focus can still be improved around dense obstructions. |
| HUD and map, 10 | Desktop and mobile viewport capture, interactive terrain atlas, local geography on the minimap, ball slots and pause menu. The hand-illustrated atlas is an approximation of the shared world geometry. |
| Performance, 5 | Measurements below apply only to the tested MacBook Air. Lower-end event hardware is still unmeasured. |

The owner reviews the 70/100 threshold against the screenshots and motion evidence. The presence of an animated stand-in for Lapras and the remaining animation and environment gaps are open acceptance items.

## Sources and media

The [reference library](../design-references/genshin/sources.md) records real Dragonspine video frame inspection and Crown observations. The [asset manifest](../design-references/assets/asset-manifest.json) pins sources and redistribution basis. VRoid Hub, Mixamo and Sketchfab were considered for the remaining bespoke character and animation needs. No separate winter character or Mixamo animation binary was imported without a verified redistribution grant. The developer footage remains at its publisher or uploader.

## Performance measurements

MacBook Air, Apple M2 with 16 GB RAM, macOS 14.7.4, Chrome 158.0.8127.109 headless, Three.js WebGL2 through ANGLE Metal on Apple M2. The 1440 × 900 desktop viewport was stationary near the Frozen Lake approach, with approximately four seconds of requestAnimationFrame intervals per preset and no browser video recorder in that test.

| Preset | Drawing buffer | Mean FPS | 95th percentile interval |
| --- | --- | --- | --- |
| Low | 640 × 400 | 60.0 | 16.8 ms |
| Medium | 1080 × 675 | 60.0 | 16.8 ms |
| High | 1440 × 900 | 51.5 | 33.4 ms |

The mobile screenshots use a 390 × 844 emulated viewport on the same Mac. They verify layout and rendering. Physical mobile and university-laptop performance remain unmeasured.

See the [gameplay clip](../design-references/comparisons/after/locomotion.webm) and [motion contact sheet](../design-references/genshin/contact-sheets/crown-locomotion.jpg).

## Rendered checks

Chrome walkthrough verified the PokéSocial Water/Ice report, atlas pin and follow distance, the forest and bridge traversal, coordinate-triggered reveal, Great Ball throw, live capture, synchronized Trainer collection and a saved lineup. The test suite separately verifies taking the first claim atomically and rejecting subsequent attempts without inventory consumption. The visual review PDF groups the actual desktop and mobile frames from the browser walkthroughs without text captions.
