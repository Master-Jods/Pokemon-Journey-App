# Crown HTTP interface

Send an `Authorization: Bearer <token>` header for private state and game actions.

| Endpoint | Input | Output |
| --- | --- | --- |
| `GET /api/config` | None | Journey App URL |
| `GET /api/updates` | None | Server-sent revision notifications with no private state |
| `GET /api/state` | Optional session | Public state and, when authorized, a private group view |
| `POST /api/login` | `station`, `group`, `pin`, and physical `terminal` and `terminalKey` | Session token and authorized state |
| `POST /api/logout` | Session | Public state after releasing the terminal |
| `POST /api/action` | `action`, `data`, and stable unique request `key` | Updated authorized state |

An invalid mutation returns a JSON `error` field. Capture, mission and market decisions run on the server. The course sends a compact control trace that the server replays. Retrying the same request key in the same scope returns current state without applying the mutation twice.

Exploration starts with `world-start`. Subsequent `world-step` requests contain the current nonce, acknowledged input sequence, a bounded fixed-step control trace, and an optional throw or interaction. The server replays movement, checks zone entry and energy, and validates position, inventory, and encounter eligibility before awarding progress.
