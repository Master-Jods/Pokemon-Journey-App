# Local station setup

Use Node.js 22 or later and the workspace's pinned pnpm version through Corepack.

```sh
corepack pnpm install --frozen-lockfile
corepack pnpm dev:crown
```

| Interface | URL path |
| --- | --- |
| Trainer | `/trainer` |
| Exploration | `/exploration` |
| PokéMart | `/pokemart` |
| Intelligence | `/intelligence` |
| PokéSocial | `/pokesocial` |
| Missions | `/missions` |
| Winter Arena | `/arena` |
| Event Admin | `/admin` |
| Public Leaderboard | `/leaderboard` |

Open each path under `http://127.0.0.1:4173`. Register `Group#1` in Trainer first. Enter that identifier and its group PIN in Exploration, PokéSocial, and Winter Arena to open the group's view. PokéMart and Missions request the identifier and PIN at confirmation. Public Intelligence scouting accepts the identifier alone. The local Admin access code is `local-host`.
Run `corepack pnpm dev:crown:journey` to start the existing Trainer App. Follow Expo's printed web URL. Set `CROWN_JOURNEY_URL` on the event server and `EXPO_PUBLIC_CROWN_URL` for Expo when the defaults differ.

## Physical event on the school network

Use Node 22.13 or later. Host one server on a machine that every station can reach on the same local network. The SQLite file lives on that host and preserves progress across restarts. Reuse the same file for the same event.

```sh
CROWN_HOST=0.0.0.0 CROWN_DB_PATH=.crown-data/event.sqlite \
CROWN_ADMIN_KEY=replace-admin-code \
corepack pnpm dev:crown
```

Replace the Admin code before launching. Station browsers use `http://<host-LAN-IP>:4173` with the paths above. If using the Expo app on another device, set `EXPO_PUBLIC_CROWN_URL` to the hosted `/trainer` URL before launching Expo.

1. Register each group in Trainer and use the same identifier at its stations.
2. Confirm a checkout and a mission from separate devices. Verify that the purchase appears in Trainer and that the mission appears in Exploration. Check that Admin shows SQLite as the event store.
3. Set the competition duration in Admin. The public leaderboard displays the remaining time. After a server restart, enter the same group identifier and PIN to resume saved progress.
4. In Winter Arena, activate and register a legal three-Pokémon lineup. The referee generates the round-robin schedule, opens each pairing and declares its winner under **Winter Arena refereeing** in Admin. The result appears in the Arena and updates the leaderboard.

The readiness panel reports how many API-backed 3D models passed server validation. Models load from the pinned asset URLs when a player discovers an encounter, so include internet access in the rehearsal.
