# Supabase setup

## Environment variables

Add these values to the server environment:

```env
NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY=<publishable-key>
SUPABASE_SERVICE_ROLE_KEY=<server-only-service-role-key>
```

The service-role key must never be exposed with a `NEXT_PUBLIC_` prefix or
shipped to browser code. The app also accepts the legacy publishable-key names
and `SUPABASE_URL`; see `lib/env.js` for the complete list.

## Database

The canonical schema is defined by the migrations in `supabase/migrations/`.
Apply them to a fresh linked project with the Supabase CLI rather than recreating
tables manually.

The schema provides:

- application profiles in `public.users`, keyed by the stable application
  `user_id`;
- private Auth0 mappings in `public.auth_identity_links`;
- completed runs in `public.games`, with `time` stored as elapsed whole seconds;
- `public.get_leaderboard(...)` for public-safe score aggregation, search, time
  filtering, stable sorting, and pagination.

The three core tables have RLS enabled and deny direct browser-role access. The
Next.js API routes use the service-role client and enforce application
authorization. `games` is not a public data feed: IP addresses and user-agent
strings must remain server-side.

## Leaderboard behavior

The application leaderboard groups signed-in players by stable application
user ID. Shared guest runs (`user_id = '000000'`) are grouped by player name,
because they share a database identity. The separate database
`get_leaderboard(...)` function excludes guest runs and is not used by the
application leaderboard routes.

Supported periods are:

- `all`
- `month`
- `week`

The API applies date filtering before grouping and returns only player ID,
display name, avatar, high score, best known duration, and games played.

## Real-time

Score saves call the `broadcast-highscore` Edge Function after a successful
database insert. The payload must contain only:

- `user_id`
- `score`
- `metadata.player_name`
- `metadata.created_at`

Do not broadcast complete `games` rows because they can contain private
diagnostics such as IP address and user-agent data. Real-time is optional: score
saving succeeds even when broadcasting fails.
