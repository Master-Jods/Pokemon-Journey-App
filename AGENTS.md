# Pokémon Journey and Christmas Crown

- Keep the existing Expo Trainer App in `main-system`. Its Christmas Crown event link opens the shared event interface.
- The browser stations live in `crown/public`. Put group mutations in `crown/state.mjs`, route and session enforcement in `crown/server.mjs`, and legal team handling in `crown/teams.mjs`.
- The event works locally with one in-memory server and supports optional Supabase persistence. See [database scope](docs/DATABASE.md).
- Run `corepack pnpm test:crown` for event changes and `corepack pnpm --filter @pokejourney/main-system exec tsc --noEmit` for Expo changes.

## White Christmas visual contract

- Use snowy white and ivory surfaces, icy blue depth, champagne gold trim, and evergreen and red accents across all stations. Give stations distinct layouts within the shared design system.
- Keep authentication, checkout, rankings, team legality, and mission rewards authoritative. Gate capture, purchase, and reward feedback on the server outcome.
- Use original or licensed visual assets and record their provenance in [Visual assets](docs/VISUAL-ASSETS.md). Keep graphics quality settings independent of game rules.
- Review desktop, mobile, and the live Exploration scene in a browser. Record the renderer and test device with FPS measurements. The owner reviews the 70/100 visual acceptance target.
