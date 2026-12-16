# Living Exploration review

## Encounter availability

Exploration's registry now requires pinned, textured, exact-form GLBs with recorded render verification. GLBs are checked for expected hash and size, self-contained textures, genuine geometry, transforms and advertised native clip names. The Three.js client uses GLTFLoader, Draco, Basis/KTX2, SkeletonUtils, independent mixers, bounded template caching and cancellable preloads. Only the common eligible pool is preloaded. Live encounters use the same 3D-only resolver at every graphics setting. Pending reports whose models lose eligibility move to unavailable and cannot consume a Poké Ball or change points. Existing Trainer collection records remain valid.

- Among-the-Shadows revision `281663d9285a4224c2db2d6d46921a27f2b3c854` lists 1,108 imported 3D entries, 221 native locomotion mappings, and zero asset-specific redistribution approvals. The PRNG-driven Christmas Crown encounter pool is currently empty.
- The locally cached upstream Pikachu and Bulbasaur GLBs each have four skins and authentic `idle`, `walk`, `run`, and `attack` clips. The seven requested Among-the-Shadows screenshots and the browser report were visually reviewed. They are evidence for that source build.
- The revision-pinned Lapras URL returned HTTP 404. The revision-pinned Alolan Vulpix GLB downloaded and parsed structurally. It has two meshes, two embedded WebP images, Draco compression, no skin and no animation channels. Both source entries carry prototype-only status. No source Pokémon GLB was bundled.
- Animated Crown models: **0**. Static or idle-only Crown models: **0**. Unavailable Crown encounter forms: **8** (Pikachu, Lapras, Swinub, Delibird, Stantler, Snorunt, Snover and Alolan Vulpix). The three previous directional assets are outside Exploration. The actual 3D capture and native Pokémon bone-playback test require a registered, working model.

## Trainer and scene

The existing VRoid-derived human now has an original red cap, the red scarf, a licensed canvas pack, and retargeted in-place motion. Bindings, clip weights, durations and sampled joint transforms are inspectable at localhost `/pokemon-preview` with `CROWN_ASSET_PREVIEW=1`. Depth and ground movement remain in the shared controller. Velocity selects walk, run or sprint with blending. Backward playback reverses the source walk. Run and sprint share the donor run cycle. Jumps, falls, landings and throws still use compact project-authored joint tracks. Dedicated start/stop and turn clips, foot locking, and fuller hand and recovery motion remain open.

The river and open lead use flowing multi-layer wave normals, analytic Fresnel sky color, glints and shoreline foam. The lead is blocked by the shared movement simulation, and the surrounding ice remains walkable. Pine crowns have per-instance wind phases. Weather drives fog, particle intensity and wind. A GPU-driven waterfall with mist marks the west riverbank. Village light flicker, footsteps, wind and water ambience are active. The scene uses a procedural sky reflection only. Planar scene reflections, underwater refraction, physical wading and splash emitters remain open. The audio inputs are original synthesized sounds.

## Browser evidence

Chromium verified a visible trainer, 13 motion states with changing sampled joint transforms, the liquid river and lake lead, and a 390 × 844 mobile layout. A tree shader compilation issue found during the first browser pass was fixed before recording the final evidence. Desktop smoke checks reported no page or shader errors. Low, Medium and High each averaged 60 FPS during brief 2.5-second stationary samples on a MacBook Air M2, 16 GB, macOS 14.7.4, Chrome 158 with ANGLE Metal WebGL2. The 95th percentile interval was 16.8, 16.7 and 16.7 ms respectively. This is a local viewport sample and physical mobile or lower-end hardware remains unmeasured.

- [Screenshot-only review](../Christmas%20Crown%20-%20December%2014%20Exploration%20Review.pdf)
- [Live river and lake motion](../design-references/comparisons/dec14/world-motion.webm)
- [Current exact-form validation](DEC14-POKEMON-VALIDATION.json)
