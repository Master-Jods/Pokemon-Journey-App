# PokeJourney

Workspace layout:

```text
pokejourney/
├── main-system/          # Mobile React Native / Expo Pokédex app
├── catching-subsystem/   # React web subsystem 1 scaffold
├── leveling-subsystem/   # React web subsystem 2 scaffold
├── shared/               # Shared constants, Pokémon data, result format
└── docs/                 # Guidelines, database schema, API format, context
```

Each system folder uses `src/frontend` and `src/backend`. For now, only the
main system has implementation files. The subsystem folders are React web
scaffolds; members can add their frontend entry at `src/frontend/main.tsx` and
their API/backend code under `src/backend`.

## Run

```bash
corepack pnpm install
npm run dev:main
npm run dev:catching
npm run dev:leveling
```

## Build

```bash
npm run build
npm run build:catching
npm run build:leveling
```

## Pokémon Day IV · The Christmas Crown

From the workspace root, install dependencies with `corepack pnpm install --frozen-lockfile`, then run `corepack pnpm dev:crown` and open [the event Trainer App](http://127.0.0.1:4173/trainer).

Run `corepack pnpm dev:crown:journey` in another terminal for the existing Expo Pokémon Journey App. Its Christmas Crown link opens the shared event Trainer. The Crown event defaults to server memory. [Optional Supabase configuration](docs/DATABASE.md) enables persistent event state. The existing Journey profile continues to use its current backend.

- [Station setup and local credentials](docs/STATION_SETUP.md)
- [Game rules](docs/GAME_RULES.md)
- [Showdown handoff](docs/SHOWDOWN_INTEGRATION.md)
- [Current progress and remaining work](docs/TASK_BOARD.md)
