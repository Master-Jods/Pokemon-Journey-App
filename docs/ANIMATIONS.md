# Animations and assets

The expedition adapts the ground movement and third-person pose logic from the provided Wednesday arcade repository at `f0b7c0f`: `src/mystery/player.ts`, `src/mystery/data/tuning.ts`, `src/three/mystery/characters.ts`, and the camera behavior in `src/three/mystery/MysteryScene.ts`. The scene uses a KayKit skeletal trainer with AnimationMixer crossfades, animated Quaternius creature stand-ins, and Kenney timber and winter props. See [Visual assets](VISUAL-ASSETS.md). The shared terrain and bridge geometry are Crown-authored. The server replays the same movement used by the client before accepting an in-world capture or mission interaction.

Use WASD or arrows to move, Shift to sprint, Space to jump, E to interact, right-click to aim, and left-click to throw. Drag the scene or click for captured mouse look. Tab opens quick inventory, M opens the map, and Esc opens settings or releases mouse capture. The on-screen controls support touch. Reduced-motion preferences pause ambient snowfall and camera bob.

The Christmas village backdrop and PokéMart attendant are original generated artwork. Pokémon sprites in station collections are from the PokeAPI sprite repository. Existing Journey artwork and sounds remain part of that application. Review upstream rights before redistributing externally.

- [Provided Wednesday arcade source](https://github.com/wednesday-pokemon/group4-wednesday-arcade)
- [PokeAPI sprite source](https://github.com/PokeAPI/sprites)
