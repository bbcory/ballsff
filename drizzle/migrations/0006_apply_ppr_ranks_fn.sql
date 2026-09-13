CREATE OR REPLACE FUNCTION public.apply_ppr_ranks(_rows jsonb)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE n integer;
BEGIN
  WITH src AS (
    SELECT (x->>'id')::uuid AS id,
           (x->>'ppr_rank')::int AS ppr_rank,
           COALESCE((x->>'proj_ppr')::numeric, 0) AS proj_ppr,
           NULLIF(x->>'adp_ppr','')::numeric AS adp_ppr
    FROM jsonb_array_elements(_rows) x
  )
  UPDATE public.nfl_players p
     SET ppr_rank = s.ppr_rank, proj_ppr = s.proj_ppr, adp_ppr = s.adp_ppr
    FROM src s WHERE p.id = s.id;
  GET DIAGNOSTICS n = ROW_COUNT;
  RETURN n;
END;
$$;

REVOKE ALL ON FUNCTION public.apply_ppr_ranks(jsonb) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.apply_ppr_ranks(jsonb) TO service_role;