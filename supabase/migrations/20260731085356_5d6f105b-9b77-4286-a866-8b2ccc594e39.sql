-- 1) Tira a semente secreta do sorteio da tabela pública de rodadas
CREATE TABLE IF NOT EXISTS public.round_seeds (
  round_id uuid PRIMARY KEY REFERENCES public.rounds(id) ON DELETE CASCADE,
  server_seed text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT ALL ON public.round_seeds TO service_role;
ALTER TABLE public.round_seeds ENABLE ROW LEVEL SECURITY;
-- Nenhuma policy: nem anon nem authenticated conseguem ler a semente.

INSERT INTO public.round_seeds (round_id, server_seed)
SELECT id, server_seed FROM public.rounds WHERE server_seed IS NOT NULL
ON CONFLICT (round_id) DO NOTHING;

DROP VIEW IF EXISTS public.rounds_public;
ALTER TABLE public.rounds DROP COLUMN IF EXISTS server_seed;

-- 2) A semente só é revelada depois que a rodada encerra (auditoria pública)
CREATE OR REPLACE FUNCTION public.revealed_seed(_round_id uuid)
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT s.server_seed
  FROM public.round_seeds s
  JOIN public.rounds r ON r.id = s.round_id
  WHERE s.round_id = _round_id
    AND r.seed_revealed_at IS NOT NULL
$$;

GRANT EXECUTE ON FUNCTION public.revealed_seed(uuid) TO anon, authenticated;

-- 3) View pública das rodadas (sem semente antes da revelação)
CREATE VIEW public.rounds_public WITH (security_invoker = true) AS
SELECT
  r.id,
  r.venue_id,
  r.code,
  r.status,
  r.mode,
  r.scheduled_at,
  r.sales_close_at,
  r.started_at,
  r.finished_at,
  r.card_price,
  r.prize_percent,
  r.pot,
  r.drawn_numbers,
  r.auto_draw,
  r.prize_line_percent,
  r.prize_double_percent,
  r.prize_full_percent,
  r.server_seed_hash,
  public.revealed_seed(r.id) AS server_seed,
  r.seed_revealed_at,
  r.created_at,
  r.updated_at
FROM public.rounds r;

GRANT SELECT ON public.rounds_public TO anon, authenticated;