-- ENUMS
CREATE TYPE public.app_role AS ENUM ('admin','bar','player');
CREATE TYPE public.round_status AS ENUM ('scheduled','selling','running','paused','finished','cancelled');
CREATE TYPE public.card_source AS ENUM ('app','printed');
CREATE TYPE public.win_pattern AS ENUM ('line','double_line','full_house');
CREATE TYPE public.ledger_type AS ENUM ('card_sale','prize_payout','adjustment','refund');

-- VENUES
CREATE TABLE public.venues (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  slug text NOT NULL UNIQUE,
  address text,
  active boolean NOT NULL DEFAULT true,
  round_interval_minutes int NOT NULL DEFAULT 5,
  card_price numeric(10,2) NOT NULL DEFAULT 5.00,
  prize_percent int NOT NULL DEFAULT 70,
  auto_draw_seconds int NOT NULL DEFAULT 4,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- PROFILES
CREATE TABLE public.profiles (
  id uuid PRIMARY KEY,
  display_name text,
  phone text,
  venue_id uuid REFERENCES public.venues(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- ROLES
CREATE TABLE public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  role public.app_role NOT NULL,
  venue_id uuid REFERENCES public.venues(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role)
$$;

CREATE OR REPLACE FUNCTION public.is_admin(_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.has_role(_user_id, 'admin')
$$;

CREATE OR REPLACE FUNCTION public.staff_venue(_user_id uuid)
RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT venue_id FROM public.user_roles WHERE user_id = _user_id AND role = 'bar' LIMIT 1
$$;

-- ROUNDS
CREATE TABLE public.rounds (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  venue_id uuid NOT NULL REFERENCES public.venues(id) ON DELETE CASCADE,
  code text NOT NULL UNIQUE,
  status public.round_status NOT NULL DEFAULT 'scheduled',
  scheduled_at timestamptz NOT NULL DEFAULT now(),
  started_at timestamptz,
  finished_at timestamptz,
  card_price numeric(10,2) NOT NULL DEFAULT 5.00,
  prize_percent int NOT NULL DEFAULT 70,
  pot numeric(12,2) NOT NULL DEFAULT 0,
  drawn_numbers int[] NOT NULL DEFAULT '{}',
  auto_draw boolean NOT NULL DEFAULT true,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX rounds_venue_idx ON public.rounds(venue_id, scheduled_at DESC);

-- CARDS
CREATE TABLE public.cards (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  round_id uuid NOT NULL REFERENCES public.rounds(id) ON DELETE CASCADE,
  venue_id uuid NOT NULL REFERENCES public.venues(id) ON DELETE CASCADE,
  serial text NOT NULL UNIQUE,
  numbers jsonb NOT NULL,
  source public.card_source NOT NULL DEFAULT 'app',
  owner_id uuid,
  owner_label text,
  price numeric(10,2) NOT NULL DEFAULT 0,
  paid boolean NOT NULL DEFAULT false,
  sold_by uuid,
  claim_token text NOT NULL DEFAULT encode(gen_random_bytes(9),'hex'),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX cards_round_idx ON public.cards(round_id);
CREATE INDEX cards_owner_idx ON public.cards(owner_id);

-- DRAWS
CREATE TABLE public.draws (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  round_id uuid NOT NULL REFERENCES public.rounds(id) ON DELETE CASCADE,
  ball int NOT NULL CHECK (ball BETWEEN 1 AND 90),
  position int NOT NULL,
  drawn_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (round_id, ball),
  UNIQUE (round_id, position)
);

-- WINNERS
CREATE TABLE public.winners (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  round_id uuid NOT NULL REFERENCES public.rounds(id) ON DELETE CASCADE,
  card_id uuid NOT NULL REFERENCES public.cards(id) ON DELETE CASCADE,
  pattern public.win_pattern NOT NULL,
  ball_count int NOT NULL DEFAULT 0,
  prize numeric(12,2) NOT NULL DEFAULT 0,
  confirmed_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (round_id, pattern, card_id)
);

-- LEDGER
CREATE TABLE public.ledger (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  venue_id uuid NOT NULL REFERENCES public.venues(id) ON DELETE CASCADE,
  round_id uuid REFERENCES public.rounds(id) ON DELETE SET NULL,
  card_id uuid REFERENCES public.cards(id) ON DELETE SET NULL,
  type public.ledger_type NOT NULL,
  amount numeric(12,2) NOT NULL,
  note text,
  actor_id uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ledger_venue_idx ON public.ledger(venue_id, created_at DESC);

-- AUDIT
CREATE TABLE public.audit_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id uuid,
  venue_id uuid,
  action text NOT NULL,
  entity text,
  entity_id uuid,
  payload jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX audit_created_idx ON public.audit_log(created_at DESC);

-- GRANTS
GRANT SELECT, INSERT, UPDATE, DELETE ON public.venues TO authenticated;
GRANT SELECT ON public.venues TO anon;
GRANT ALL ON public.venues TO service_role;

GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.rounds TO authenticated;
GRANT SELECT ON public.rounds TO anon;
GRANT ALL ON public.rounds TO service_role;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.cards TO authenticated;
GRANT ALL ON public.cards TO service_role;

GRANT SELECT, INSERT ON public.draws TO authenticated;
GRANT SELECT ON public.draws TO anon;
GRANT ALL ON public.draws TO service_role;

GRANT SELECT, INSERT, DELETE ON public.winners TO authenticated;
GRANT SELECT ON public.winners TO anon;
GRANT ALL ON public.winners TO service_role;

GRANT SELECT, INSERT ON public.ledger TO authenticated;
GRANT ALL ON public.ledger TO service_role;

GRANT SELECT ON public.audit_log TO authenticated;
GRANT ALL ON public.audit_log TO service_role;

-- RLS
ALTER TABLE public.venues ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rounds ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cards ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.draws ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.winners ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ledger ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_log ENABLE ROW LEVEL SECURITY;

-- venues
CREATE POLICY "venues public read" ON public.venues FOR SELECT TO anon, authenticated USING (active);
CREATE POLICY "venues admin all" ON public.venues FOR ALL TO authenticated
  USING (public.is_admin(auth.uid())) WITH CHECK (public.is_admin(auth.uid()));
CREATE POLICY "venues staff update" ON public.venues FOR UPDATE TO authenticated
  USING (id = public.staff_venue(auth.uid())) WITH CHECK (id = public.staff_venue(auth.uid()));

-- profiles
CREATE POLICY "profiles own read" ON public.profiles FOR SELECT TO authenticated
  USING (id = auth.uid() OR public.is_admin(auth.uid()));
CREATE POLICY "profiles own insert" ON public.profiles FOR INSERT TO authenticated
  WITH CHECK (id = auth.uid());
CREATE POLICY "profiles own update" ON public.profiles FOR UPDATE TO authenticated
  USING (id = auth.uid() OR public.is_admin(auth.uid()))
  WITH CHECK (id = auth.uid() OR public.is_admin(auth.uid()));

-- user_roles
CREATE POLICY "roles own read" ON public.user_roles FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.is_admin(auth.uid()));
CREATE POLICY "roles admin write" ON public.user_roles FOR ALL TO authenticated
  USING (public.is_admin(auth.uid())) WITH CHECK (public.is_admin(auth.uid()));

-- rounds
CREATE POLICY "rounds public read" ON public.rounds FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "rounds admin all" ON public.rounds FOR ALL TO authenticated
  USING (public.is_admin(auth.uid())) WITH CHECK (public.is_admin(auth.uid()));
CREATE POLICY "rounds staff write" ON public.rounds FOR INSERT TO authenticated
  WITH CHECK (venue_id = public.staff_venue(auth.uid()));
CREATE POLICY "rounds staff update" ON public.rounds FOR UPDATE TO authenticated
  USING (venue_id = public.staff_venue(auth.uid())) WITH CHECK (venue_id = public.staff_venue(auth.uid()));

-- cards
CREATE POLICY "cards own read" ON public.cards FOR SELECT TO authenticated
  USING (owner_id = auth.uid() OR public.is_admin(auth.uid()) OR venue_id = public.staff_venue(auth.uid()));
CREATE POLICY "cards staff insert" ON public.cards FOR INSERT TO authenticated
  WITH CHECK (public.is_admin(auth.uid()) OR venue_id = public.staff_venue(auth.uid()));
CREATE POLICY "cards staff update" ON public.cards FOR UPDATE TO authenticated
  USING (public.is_admin(auth.uid()) OR venue_id = public.staff_venue(auth.uid()))
  WITH CHECK (public.is_admin(auth.uid()) OR venue_id = public.staff_venue(auth.uid()));
CREATE POLICY "cards admin delete" ON public.cards FOR DELETE TO authenticated
  USING (public.is_admin(auth.uid()));

-- draws
CREATE POLICY "draws public read" ON public.draws FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "draws staff insert" ON public.draws FOR INSERT TO authenticated
  WITH CHECK (public.is_admin(auth.uid()) OR EXISTS (
    SELECT 1 FROM public.rounds r WHERE r.id = round_id AND r.venue_id = public.staff_venue(auth.uid())));

-- winners
CREATE POLICY "winners public read" ON public.winners FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "winners staff insert" ON public.winners FOR INSERT TO authenticated
  WITH CHECK (public.is_admin(auth.uid()) OR EXISTS (
    SELECT 1 FROM public.rounds r WHERE r.id = round_id AND r.venue_id = public.staff_venue(auth.uid())));
CREATE POLICY "winners admin delete" ON public.winners FOR DELETE TO authenticated
  USING (public.is_admin(auth.uid()));

-- ledger
CREATE POLICY "ledger read scoped" ON public.ledger FOR SELECT TO authenticated
  USING (public.is_admin(auth.uid()) OR venue_id = public.staff_venue(auth.uid()));
CREATE POLICY "ledger insert scoped" ON public.ledger FOR INSERT TO authenticated
  WITH CHECK (public.is_admin(auth.uid()) OR venue_id = public.staff_venue(auth.uid()));

-- audit
CREATE POLICY "audit read scoped" ON public.audit_log FOR SELECT TO authenticated
  USING (public.is_admin(auth.uid()) OR venue_id = public.staff_venue(auth.uid()));

-- updated_at trigger
CREATE OR REPLACE FUNCTION public.touch_updated_at() RETURNS trigger
LANGUAGE plpgsql SET search_path = public AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END; $$;

CREATE TRIGGER venues_touch BEFORE UPDATE ON public.venues FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE TRIGGER profiles_touch BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE TRIGGER rounds_touch BEFORE UPDATE ON public.rounds FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- profile on signup
CREATE OR REPLACE FUNCTION public.handle_new_user() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.profiles (id, display_name, phone)
  VALUES (NEW.id, COALESCE(NEW.raw_user_meta_data->>'display_name', split_part(NEW.email,'@',1)), NEW.raw_user_meta_data->>'phone')
  ON CONFLICT (id) DO NOTHING;
  INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'player') ON CONFLICT DO NOTHING;
  RETURN NEW;
END; $$;

CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- realtime
ALTER TABLE public.rounds REPLICA IDENTITY FULL;
ALTER TABLE public.draws REPLICA IDENTITY FULL;
ALTER TABLE public.winners REPLICA IDENTITY FULL;
ALTER PUBLICATION supabase_realtime ADD TABLE public.rounds;
ALTER PUBLICATION supabase_realtime ADD TABLE public.draws;
ALTER PUBLICATION supabase_realtime ADD TABLE public.winners;

-- seed venue demo
INSERT INTO public.venues (name, slug, address, round_interval_minutes, card_price, prize_percent)
VALUES ('Bar do Mago', 'bar-do-mago', 'Rua da Quebrada, 100', 5, 5.00, 70);
