# Event readiness checklist

## Before opening registration

- [ ] Deploy a single authoritative Crown Web Service and set the host access code. Use a persistent disk-mounted SQLite path or configure Supabase with the included migration and service credential.
- [ ] Take a backup. Restore a copy in a rehearsal environment and verify group records, wallet, collection, matches, and phase.
- [ ] Open Admin and verify storage, eligible model count, starting resources, readiness, and event duration. Keep any pre-event reset test scoped to an unused group.
- [ ] Assign group identifiers and PINs. Test the same credentials across two devices and verify an incorrect PIN is rejected.
- [ ] Connect the actual school Wi-Fi and test the Trainer event URL on a phone, plus all terminal links on intended station devices.

## Rehearse the player flow

- [ ] Record device, browser, GPU renderer and FPS in the live Exploration scene. Check map input, movement, camera, sighting art, model load time and animated encounter.
- [ ] On separate devices, read exact coordinates in PokéSocial, enter the waypoint, approach it, reveal and capture. Verify one ball spent, capture at level 1 and the claim closed globally.
- [ ] Accept a quest while Exploration is open. Complete the objectives and verify mission tracker, wallet, Trainer and PokéSocial rewards without refresh.
- [ ] Buy Rare Candy, verify stock and wallet, level a Pokémon and compare the displayed stats. Search the rival's public collection and review counter recommendations.
- [ ] Rehearse at anticipated concurrency. Record API p50/p95, revision-to-screen latency, model load time, persistence failures and browser/server errors. Temporarily disconnect a participant and verify recovery without duplicate spending.

## Run the tournament

- [ ] Confirm Showdown accounts and import the actual three-Pokémon TXT. Rehearse a hosted challenge using the agreed custom rules and verify real levels, prohibited items and mechanics.
- [ ] Enter preparation, then switch to tournament and verify purchases, captures, new missions and leveling are blocked.
- [ ] Generate the schedule and compare the number of pairings with N × (N − 1) / 2. For six groups, expect five rounds and fifteen matches. Explain the knockout and shared placing rules.
- [ ] Open a pairing, verify both registered usernames against the replay, record both knockout counts and declare the winner. Check the Arena result, championship order and duplicate-submission rejection.
- [ ] Restart the deployed service during rehearsal, reauthenticate and verify previously committed progress. At the end of the event, save results and take the final backup.

## Persistent SQLite recovery

Mount the disk and place the configured database under its mount path. Create a consistent backup with `sqlite3 /mount/crown.sqlite ".backup /mount/crown-backup.sqlite"`. Verify the backup with `sqlite3 /mount/crown-backup.sqlite "PRAGMA integrity_check;"`. Store the backup with restricted access because it includes credential hashes. Rehearse restoration into a separate service first. For an actual restore, stop the service, retain the old DB and its WAL artifacts together, then configure a copy of the verified backup as the new DB path and start one service instance. With Supabase, use the project's managed backup and restore controls and verify the Crown event row and revision before resuming writes.
