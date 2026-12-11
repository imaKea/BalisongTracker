-- 0032: Atomic rate limiting (REVIEW #7, #12)
--
-- The old check_rate_limit(p_key,...) RPC never existed, and the TypeScript
-- read-then-write fallback raced under concurrency (two requests could read
-- the same count and both pass). This function performs the increment as a
-- single atomic upsert and returns whether the caller is within the limit.
--
-- Executable by service_role ONLY: the Next.js server calls it through the
-- admin client. PUBLIC/anon/authenticated are explicitly revoked so a client
-- holding the public anon key cannot read, probe, or burn other keys'
-- counters through PostgREST.

CREATE OR REPLACE FUNCTION public.bump_rate_limit(
  p_key text,
  p_limit integer,
  p_window_seconds integer
)
RETURNS boolean
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_count integer;
BEGIN
  INSERT INTO public.rate_limits (key, count, window_start)
  VALUES (p_key, 1, now())
  ON CONFLICT (key) DO UPDATE SET
    count = CASE
      WHEN rate_limits.window_start < now() - make_interval(secs => p_window_seconds)
        THEN 1
      ELSE rate_limits.count + 1
    END,
    window_start = CASE
      WHEN rate_limits.window_start < now() - make_interval(secs => p_window_seconds)
        THEN now()
      ELSE rate_limits.window_start
    END
  RETURNING count INTO v_count;

  RETURN v_count <= p_limit;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.bump_rate_limit(text, integer, integer)
  FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.bump_rate_limit(text, integer, integer)
  TO service_role;
