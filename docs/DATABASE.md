# Data model for the database phase

Crown starts with its existing local event store. Existing Pokémon Journey Supabase files continue to serve the legacy player profile.

To enable persistence, apply [001_event_state.sql](../crown/supabase/migrations/001_event_state.sql) in the intended Supabase project, then set the server-side environment variables in [crown/.env.example](../crown/.env.example). Launch one authoritative Crown server for each `CROWN_EVENT_ID`.

The write RPC compares revisions and commits the snapshot and notification revision together. The revision table is the only Crown table added to Supabase Realtime. The service key stays on the server. Browser clients receive an invalidation and fetch their existing role-filtered state. Local mode uses the same browser flow. Movement checkpoints run in memory and are persisted incidentally when a shared game action changes the event version.

```mermaid
erDiagram
  GROUP ||--o{ MEMBER : includes
  MEMBER ||--o{ SESSION : authenticates
  TERMINAL ||--o{ SESSION : hosts
  GROUP ||--o{ OWNED_POKEMON : owns
  LOCATION ||--o{ OWNED_POKEMON : capture_origin
  GROUP ||--o{ MISSION_ACCEPTANCE : accepts
  MISSION ||--o{ MISSION_ACCEPTANCE : tracks
  GROUP ||--o{ LINEUP : saves
  GROUP ||--o| ARENA_REGISTRATION : registers
  GROUP ||--o{ ACTIVITY : generates
  ACTIVITY ||--o| POST : verifies
  GROUP ||--o{ PURCHASE : makes
  PRODUCT ||--o{ PRICE_HISTORY : tracks
```

The data model describes entities represented in the current runtime and their intended relationships. A future persistent implementation should preserve constraints around one active physical session per member and terminal, exactly-once mission rewards, validated ownership, and atomic checkout.
