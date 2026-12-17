# Running a development event

The default listener is loopback only. A controlled LAN run can set `CROWN_HOST=0.0.0.0`, point `CROWN_JOURNEY_URL` and `EXPO_PUBLIC_CROWN_URL` at the host laptop, and give each station the LAN URL. Set `CROWN_ADMIN_KEY` to an operator-managed value. Place the process behind HTTPS if testing across an untrusted network.

The default local session stores live progress in memory. Restarting it resets the demo. For optional Supabase persistence, follow [Database](DATABASE.md) and run one authoritative Crown server per event ID. Production identity and terminal enrollment remain separate deployment work.

Set `CROWN_EVENT_START` to the scheduled start as an ISO timestamp with an explicit offset to enable the public countdown. The board displays the published event date when a start time has yet to be configured.

## Render deployment and traffic

Deploy one Crown Node web service from the repository root. Use `corepack pnpm install --frozen-lockfile` to build and `node crown/server.mjs` to start. Set `CROWN_HOST=0.0.0.0`. Crown uses Render's `PORT` when `CROWN_PORT` is unset. Use `/api/config` for the HTTP health check.

[Render's load balancer](https://render.com/docs/web-services#connect-to-your-web-service) terminates HTTPS and forwards station traffic. Run one Crown instance for the current event. Use a larger single instance if a concurrent-device rehearsal shows CPU or memory pressure. Group sessions, Exploration checkpoints, and live streams depend on the authoritative process. Horizontal scaling requires shared sessions, cross-instance revision delivery, and transaction-safe authoritative mutations before enabling additional replicas.

Use the Trainer event link to register a group identifier such as `Group#1` first. Shared stations use the identifier from the current checkout or mission confirmation. Confirm checkout and missions using the group identifier and PIN. Admin uses a separate host access code. Production startup requires configured persistent storage.

With SQLite or Supabase enabled, current station sessions survive server restarts. Sessions still close on logout, group PIN reset or 30 minutes of inactivity. The first release with persistent sessions requires players to re-enter credentials once for sessions created on older builds.
