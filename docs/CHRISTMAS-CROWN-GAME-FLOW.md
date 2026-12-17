# Christmas Crown game flow

## 1. Register and authenticate

The player opens the event through the mobile Trainer App. The organizer can assign a group PIN, or the first Trainer registration can choose a 6–12 digit PIN. A group uses the same identifier and PIN across devices. PokéMart and Missions take both at confirmation. Public opponent scouting requires only the group identifier. Admin requires its separate host access code.

| Starting resource | Quantity |
|---|---:|
| PokéCoins | 2,000 |
| Poké Balls | 10 |
| Great Balls | 3 |
| Ultra Balls | 1 |
| Rare Candies | 5 |
| Owned Pokémon, reputation and Christmas Points | 0 |

Initial allowances apply once. Admin can configure them during registration for groups that have yet to register. Active group progress survives on persistent storage. A migrated group that previously used public identifiers needs an organizer-assigned PIN and retains its saved progress.

## 2. Scout and explore

The API-backed roster contains 75 eligible species. The 25 Crown tier entries include 10 actual Gen IX pseudo-legendaries and 15 event rarity picks. Each actual pseudo-legendary counts toward the two-per-group capture limit and the one-per-official-lineup limit.

PokéSocial is public and lists species, artwork, type, classification, rarity, habitat, X/Y/Z, report time and status. Posting, replies and likes use the group PIN at confirmation. The explorer copies the coordinates to the Exploration Atlas, then walks to the waypoint using its distance and direction. The Atlas automatically displays landmarks and region information. Entering the discovery area reveals the encounter to the explorer holding the reservation. Sightings have no time limit. Reservations last 45 seconds, and a failed valid throw renews the reservation until the third failure ends the sighting. The first successful claim closes the encounter for everyone.

| Rarity | Poké Ball | Great Ball | Ultra Ball |
|---|---:|---:|---:|
| Common | 85% | 95% | 100% |
| Uncommon | 65% | 85% | 95% |
| Rare | 40% | 65% | 85% |
| Very rare | 25% | 45% | 70% |
| Crown tier | 10% | 25% | 50% |

Each valid throw consumes one ball. Captures enter the shared Trainer collection at level 1. The group's first catch of a species grants 20 Christmas Points and 2 reputation. A capture may also complete an accepted mission.

## 3. Earn rewards and build the team

Accept up to three missions at a time. An open Exploration session receives mission changes through server-sent revision notices and regular state reconciliation. Gifts, compass recovery, deliveries, region visits, sightings and captures have server-verified objectives. Completion automatically updates wallet, Rare Candies, reputation, Christmas Points and the verified PokéSocial feed.

The shared PokéMart changes prices using recorded sales and stock. Every two minutes, a smoothed sales forecast feeds price evaluation. Low stock can schedule a delayed restock, with up to two restocks per item. Individual Rare Candies and both pack sizes draw from one stock. Checkout validates the quoted prices and applies reputation discounts.

Public scouting shows caught Pokémon, levels, stats, weaknesses, resistances, immunities and official win/loss history. Authenticated Intelligence provides counter suggestions based on current sightings, type matchups, travel costs and ball availability. Optional recommendation sharing uses a research credit. Rare Candies level owned Pokémon one level each, capped at level 50.

## 4. Freeze preparation, compete and rank

The event runs through **registration → exploration → final preparation → tournament → results**. The prep cutoff blocks captures, new missions, shopping and leveling on the server. Groups may revise legal lineups between official matches.

The host generates a round-robin schedule. Use exactly three owned Pokémon, activate the lineup, and register a Showdown username in Arena. The referee opens a scheduled pairing when both groups are registered. Crown locks a snapshot of both registrations. Use the Showdown TXT or copied team text for team import. CSV is available for analysis. The local Showdown simulator was tested with levels 6, 25 and 50 using National Dex custom rules, no held items, Terastal Clause and Dynamax Clause. The actual event challenge on the hosted Showdown service remains a rehearsal item.

After the battle, the referee declares the winner and records the replay or match reference and each group's verified knockout count. A public Showdown replay URL is checked against both registered usernames and the declared winner. Crown awards 300 points to the winner and 50 to the other group, then unlocks both registrations. The championship ranks by official wins, head-to-head wins among tied groups, verified knockout differential, mission points and total Christmas Points. If legacy results lack knockout statistics, differential is omitted for the entire standings. Fully tied groups share a rank.
