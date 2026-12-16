# Christmas Crown V3 verification

Each application has a scoped entry point, login and title. The Trainer site uses its own five tabs and opens independently of the terminal interfaces. Expo keeps its existing event link. Local preview uses the same server for all routes.

For distinct browser origins sharing one live process, set `CROWN_APP_HOSTS='{"trainer.example.com":"trainer","exploration.example.com":"exploration"}'` and route those hosts through the reverse proxy while preserving the Host header. Configure the proxy to accept the intended event hosts. Production DNS, hosting and Supabase were outside this local rollout.

The scheduler issues time-limited PokéSocial sightings independently of user posts. Each report publishes a search waypoint. The server records the individual discovery only after validating the player's position near the private encounter point. Capture requires that discovery, validates the action and inventory, and commits the first successful claim with the collection update. Concurrent attempts and expiry are covered by the event test suite.

Exploration uses an illustrated terrain atlas and the existing region renderer with a rigged Ranger, discovery effects and animated creature stand-ins. The remaining visual gaps are species-accurate licensed creature models, a bespoke winter trainer outfit, and environment and animation fidelity against the requested Genshin benchmark. See [model rights and inventory](V3-ASSET-DECISIONS.md). There is no validated 70/100 score.
