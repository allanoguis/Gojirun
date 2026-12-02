CREATE TABLE public.users (
  user_id text PRIMARY KEY,
  email text,
  fullname text NOT NULL,
  profile_image_url text,
  created_at timestamptz NOT NULL DEFAULT now(),
  last_sign_in_at timestamptz
);

CREATE TABLE public.auth_identity_links (
  auth0_subject text PRIMARY KEY,
  app_user_id text NOT NULL REFERENCES public.users(user_id) ON UPDATE CASCADE ON DELETE RESTRICT,
  email text,
  linked_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.games (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id text NOT NULL REFERENCES public.users(user_id) ON UPDATE CASCADE ON DELETE RESTRICT,
  player_name text NOT NULL,
  score integer NOT NULL CHECK (score >= 0),
  time integer CHECK (time >= 0),
  ip_address text,
  device_type text,
  user_agent text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX games_user_created_at_idx
  ON public.games (user_id, created_at DESC);

CREATE INDEX games_created_at_idx
  ON public.games (created_at DESC);

CREATE INDEX games_user_score_idx
  ON public.games (user_id, score DESC);

CREATE INDEX auth_identity_links_app_user_id_idx
  ON public.auth_identity_links (app_user_id);

CREATE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $function$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$function$;

CREATE TRIGGER games_set_updated_at
BEFORE UPDATE ON public.games
FOR EACH ROW
EXECUTE FUNCTION public.set_updated_at();

CREATE FUNCTION public.get_leaderboard(
  p_limit integer DEFAULT 10,
  p_offset integer DEFAULT 0,
  p_search text DEFAULT NULL,
  p_period text DEFAULT 'all'
)
RETURNS TABLE (
  player_id text,
  player_name text,
  profile_image_url text,
  score integer,
  best_time integer,
  games_played bigint,
  latest_played_at timestamptz,
  total_count bigint
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $function$
  WITH parameters AS (
    SELECT
      CASE lower(coalesce(p_period, 'all'))
        WHEN 'week' THEN now() - interval '7 days'
        WHEN 'month' THEN now() - interval '1 month'
        ELSE NULL
      END AS since_at,
      nullif(trim(coalesce(p_search, '')), '') AS search
  ),
  aggregated AS (
    SELECT
      g.user_id AS player_id,
      u.fullname AS player_name,
      u.profile_image_url,
      max(g.score) AS score,
      min(g.time) FILTER (WHERE g.time IS NOT NULL) AS best_time,
      count(*) AS games_played,
      max(g.created_at) AS latest_played_at
    FROM public.games AS g
    JOIN public.users AS u ON u.user_id = g.user_id
    CROSS JOIN parameters AS p
    WHERE
      g.user_id <> '000000'
      AND (p.since_at IS NULL OR g.created_at >= p.since_at)
      AND (p.search IS NULL OR u.fullname ILIKE '%' || p.search || '%')
    GROUP BY g.user_id, u.fullname, u.profile_image_url
  )
  SELECT
    aggregated.*,
    count(*) OVER () AS total_count
  FROM aggregated
  ORDER BY score DESC, best_time ASC NULLS LAST, player_id ASC
  LIMIT least(greatest(coalesce(p_limit, 10), 1), 50)
  OFFSET greatest(coalesce(p_offset, 0), 0);
$function$;

ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.auth_identity_links ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.games ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.users FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.auth_identity_links FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.games FROM PUBLIC, anon, authenticated;

REVOKE ALL ON FUNCTION public.get_leaderboard(integer, integer, text, text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_leaderboard(integer, integer, text, text)
  TO service_role;

REVOKE ALL ON FUNCTION public.set_updated_at() FROM PUBLIC, anon, authenticated;

INSERT INTO public.users (user_id, fullname)
VALUES ('000000', 'Guest Player')
ON CONFLICT (user_id) DO NOTHING;
