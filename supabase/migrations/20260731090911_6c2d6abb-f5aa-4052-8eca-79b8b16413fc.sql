ALTER TABLE public.venues
  ADD COLUMN IF NOT EXISTS prize_line_percent integer NOT NULL DEFAULT 20,
  ADD COLUMN IF NOT EXISTS prize_double_percent integer NOT NULL DEFAULT 30,
  ADD COLUMN IF NOT EXISTS prize_full_percent integer NOT NULL DEFAULT 50,
  ADD COLUMN IF NOT EXISTS min_guaranteed_pot numeric(12,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS reserve_percent integer NOT NULL DEFAULT 0;

ALTER TABLE public.venues
  ADD CONSTRAINT venues_prize_split_check
  CHECK (prize_line_percent + prize_double_percent + prize_full_percent = 100);

ALTER TABLE public.venues
  ADD CONSTRAINT venues_reserve_check CHECK (reserve_percent BETWEEN 0 AND 100);