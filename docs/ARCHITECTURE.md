# Christmas Crown architecture

The existing workspace keeps the Expo-based Pokémon Journey App and its catching and leveling subsystems. Crown stations run from one local Node process. The Expo app links to the event Trainer area. Its original personal profile and the event group are separate data models.

```mermaid
flowchart LR
  J[Pokémon Journey Expo app] --> T[Event Trainer]
  T --> S[Node HTTP server]
  X[Six physical stations] --> S
  A[Admin and public display] --> S
  S --> E[Event state]
  E --> W[World data and route weights]
  E --> P[Course replay and capture]
  E --> I[Analytics and market updates]
  E --> D[Showdown set validation]
  D --> F[Team TXT and Arena registration]
  F --> B[External Pokémon Showdown]
```

Sessions carry individual and station identity. A station credential and unique terminal ID are needed to create a physical session. The server owns mutations, applies them synchronously after authorization, and returns the updated view. Station updates use server-sent revision events and a polling fallback. The 3D loop stays mounted through travel, capture, and mission changes. Movement runs at a fixed 30 Hz locally. The server consumes bounded input checkpoints, so database writes are limited to shared game mutations. Optional Supabase persistence subscribes to a revision-only Realtime table.
