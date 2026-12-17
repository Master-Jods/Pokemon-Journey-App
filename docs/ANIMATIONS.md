# Animations and assets

The expedition adapts the ground movement and third-person pose logic from the provided Wednesday arcade repository at `f0b7c0f`: `src/mystery/player.ts`, `src/mystery/data/tuning.ts`, `src/three/mystery/characters.ts`, and the camera behavior in `src/three/mystery/MysteryScene.ts`. The scene uses a KayKit skeletal trainer with AnimationMixer crossfades, animated Quaternius creature stand-ins, and Kenney timber and winter props. See [Visual assets](VISUAL-ASSETS.md). The shared terrain and bridge geometry are Crown-authored. The server replays the same movement used by the client before accepting an in-world capture or mission interaction.

Use WASD or arrows to move, Shift to sprint, Space to jump, E to interact, F to toggle aim, the arrow keys to steer while aiming, and R to throw. Use 1–3 to select a ball. Drag the scene or click for captured mouse look outside aim mode. Tab opens quick inventory, M opens the map, and Esc opens settings or releases mouse capture. The on-screen controls support touch. Reduced-motion preferences pause ambient snowfall and camera bob.

The Christmas village backdrop and PokéMart attendant are original generated artwork. Pokémon sprites in station collections are from the PokeAPI sprite repository. Existing Journey artwork and sounds remain part of that application. Review upstream rights before redistributing externally.

- [Provided Wednesday arcade source](https://github.com/wednesday-pokemon/group4-wednesday-arcade)
- [PokeAPI sprite source](https://github.com/PokeAPI/sprites)

The trainer's original run and sprint clips use alternating arm swing, delayed elbow flex and wrist motion, and torso counter-rotation. Slight shoulder clearance and an eased camera offset keep the hands visible from the normal third-person play angle. The camera returns toward center for aiming and omits the running offset when reduced motion is enabled. The animation references were Epic's [Game Animation Sample](https://dev.epicgames.com/documentation/unreal-engine/game-animation-sample-project-in-unreal-engine) for responsive third-person locomotion and Animation Mentor's [character gait breakdown](https://www.animationmentor.com/blog/tutorial-animating-big-and-small-characters/) for motion overlap.
