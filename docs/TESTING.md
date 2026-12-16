# Verification

```sh
corepack pnpm test:crown
corepack pnpm --filter @pokejourney/main-system exec tsc --noEmit
```

The event test suite covers weighted routing, reproducible course verification, shared group state, capture, mission rewards, idempotent checkout, social rewards, cross-station authorization, Showdown TXT validation and Arena lineup snapshots.

For a physical dry run, sign into Missions and Exploration using distinct member PINs for the same group, accept Frozen Lake, travel and finish the course, then attempt a catch. Check the Trainer collection and public leaderboard. Repeat with PokéMart and Intelligence open to test cross-screen updates.
