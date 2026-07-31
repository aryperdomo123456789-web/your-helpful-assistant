-- 1. Round mode
DO $$ BEGIN
  CREATE TYPE public.round_mode AS ENUM ('venue', 'online');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

ALTER TABLE public.rounds
  ADD COLUMN IF NOT EXISTS mode public.round_mode NOT NULL DEFAULT 'venue',
  ADD COLUMN IF NOT EXISTS server_seed text,
  ADD COLUMN IF NOT EXISTS server_seed_hash text,
  ADD COLUMN IF NOT EXISTS seed_revealed_at timestamptz,
  ADD COLUMN IF NOT EXISTS sales_close_at timestamptz,
  ADD COLUMN IF NOT EXISTS prize_line_percent integer NOT NULL DEFAULT 20,
  ADD COLUMN IF NOT EXISTS prize_double_percent integer NOT NULL DEFAULT 30,
  ADD COLUMN IF NOT EXISTS prize_full_percent integer NOT NULL DEFAULT 50;

ALTER TABLE public.venues
  ADD COLUMN IF NOT EXISTS is_online boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS max_cards_per_player integer NOT NULL DEFAULT 6;

-- Protect the secret seed: public read policy must not leak an unrevealed seed.
DROP POLICY IF EXISTS "rounds public read" ON public.rounds;
CREATE POLICY "rounds public read" ON public.rounds
  FOR SELECT TO anon, authenticated USING (true);

CREATE OR REPLACE VIEW public.rounds_public
WITH (security_invoker = true) AS
  SELECT id, venue_id, code, status, mode, scheduled_at, sales_close_at, started_at,
         finished_at, card_price, prize_percent, pot, drawn_numbers, auto_draw,
         prize_line_percent, prize_double_percent, prize_full_percent,
         server_seed_hash,
         CASE WHEN seed_revealed_at IS NOT NULL THEN server_seed ELSE NULL END AS server_seed,
         seed_revealed_at, created_at, updated_at
  FROM public.rounds;

GRANT SELECT ON public.rounds_public TO anon, authenticated;

-- 2. Player wallet
CREATE TABLE IF NOT EXISTS public.wallets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  balance numeric(12,2) NOT NULL DEFAULT 0,
  total_deposited numeric(12,2) NOT NULL DEFAULT 0,
  total_withdrawn numeric(12,2) NOT NULL DEFAULT 0,
  blocked boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.wallets TO authenticated;
GRANT ALL ON public.wallets TO service_role;
ALTER TABLE public.wallets ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "wallet own read" ON public.wallets;
CREATE POLICY "wallet own read" ON public.wallets
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.is_admin(auth.uid()));

DO $$ BEGIN
  CREATE TYPE public.wallet_tx_type AS ENUM ('deposit','withdrawal','card_purchase','prize','refund','adjustment');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS public.wallet_transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  wallet_id uuid NOT NULL REFERENCES public.wallets(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  type public.wallet_tx_type NOT NULL,
  amount numeric(12,2) NOT NULL,
  balance_after numeric(12,2) NOT NULL,
  round_id uuid REFERENCES public.rounds(id) ON DELETE SET NULL,
  card_id uuid REFERENCES public.cards(id) ON DELETE SET NULL,
  reference text UNIQUE,
  note text,
  actor_id uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS wallet_tx_user_idx ON public.wallet_transactions(user_id, created_at DESC);

GRANT SELECT ON public.wallet_transactions TO authenticated;
GRANT ALL ON public.wallet_transactions TO service_role;
ALTER TABLE public.wallet_transactions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "wallet tx own read" ON public.wallet_transactions;
CREATE POLICY "wallet tx own read" ON public.wallet_transactions
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.is_admin(auth.uid()));

-- 3. Atomic wallet movement (service role only path via server functions)
CREATE OR REPLACE FUNCTION public.wallet_move(
  _user_id uuid,
  _type public.wallet_tx_type,
  _amount numeric,
  _reference text DEFAULT NULL,
  _round_id uuid DEFAULT NULL,
  _card_id uuid DEFAULT NULL,
  _note text DEFAULT NULL,
  _actor_id uuid DEFAULT NULL
) RETURNS public.wallet_transactions
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  w public.wallets;
  tx public.wallet_transactions;
BEGIN
  INSERT INTO public.wallets (user_id) VALUES (_user_id)
    ON CONFLICT (user_id) DO NOTHING;

  SELECT * INTO w FROM public.wallets WHERE user_id = _user_id FOR UPDATE;

  IF w.blocked THEN
    RAISE EXCEPTION 'Carteira bloqueada.';
  END IF;

  IF _reference IS NOT NULL THEN
    SELECT * INTO tx FROM public.wallet_transactions WHERE reference = _reference;
    IF FOUND THEN
      RETURN tx;
    END IF;
  END IF;

  IF w.balance + _amount < 0 THEN
    RAISE EXCEPTION 'Saldo insuficiente.';
  END IF;

  UPDATE public.wallets
     SET balance = balance + _amount,
         total_deposited = total_deposited + (CASE WHEN _type = 'deposit' THEN GREATEST(_amount, 0) ELSE 0 END),
         total_withdrawn = total_withdrawn + (CASE WHEN _type = 'withdrawal' THEN GREATEST(-_amount, 0) ELSE 0 END),
         updated_at = now()
   WHERE id = w.id
  RETURNING * INTO w;

  INSERT INTO public.wallet_transactions
    (wallet_id, user_id, type, amount, balance_after, round_id, card_id, reference, note, actor_id)
  VALUES (w.id, _user_id, _type, _amount, w.balance, _round_id, _card_id, _reference, _note, _actor_id)
  RETURNING * INTO tx;

  RETURN tx;
END $$;

REVOKE ALL ON FUNCTION public.wallet_move(uuid, public.wallet_tx_type, numeric, text, uuid, uuid, text, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.wallet_move(uuid, public.wallet_tx_type, numeric, text, uuid, uuid, text, uuid) TO service_role;