# Devil Game Hub Backend (Phase 1)

## Setup
1. Install wrangler: `npm i -g wrangler`
2. Create D1 DB: `npx wrangler d1 create devil_game_hub` (copy database_id into wrangler.toml)
3. Apply migration: `npx wrangler d1 execute devil_game_hub --file=./migrations/0001_init.sql`
4. Set secret: `npx wrangler secret put FIREBASE_SERVICE_ACCOUNT` (paste service account JSON)
5. Dev: `npx wrangler dev`
6. Test: `curl http://localhost:8787/health` and `curl -H "Authorization: Bearer <FIREBASE_ID_TOKEN>" http://localhost:8787/me`

## Notes
- Firebase used only for auth token verification.
- All app data in D1.
- Phase 1 only: schema + protected /me endpoint.
