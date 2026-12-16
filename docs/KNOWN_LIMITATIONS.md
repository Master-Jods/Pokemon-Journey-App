# Current limits

- Crown defaults to local in-memory operation. The optional Supabase migration and adapter persist shared state. No hosted Crown migration was applied as part of local verification. Terminal and member authentication still use the existing Crown session system.
- The existing Pokémon Journey player profile remains separate from the Crown group account. The Expo app opens the event Trainer App. The event Trainer App has its own account view and local tabs.
- Exploration uses the current browser JavaScript and Three.js renderer. The avatar is a CC0 VRoid human with retargeted Quaternius locomotion, a Crown scarf, and event-specific gesture tracks. Encounters use licensed animated 3D creature stand-ins rather than species-accurate models. A React Three Fiber and Rapier port, typed controller migration, species-accurate licensed creature models and a bespoke winter trainer outfit remain pending. Server replay validates movement, range, inventory and population. It cannot attest that a human generated the input.
- Winter Arena supports registration and Showdown handoff. Matchmaking, replay verification and battle effects on the event leaderboard are pending.
- Advanced battle modeling, dynamic mission templates beyond habitat objectives, full social moderation and NLP, terminal hardware enrollment, and a full Admin configuration console are pending.
