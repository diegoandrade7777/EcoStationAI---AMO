CREATE TYPE public.app_role AS ENUM ('admin', 'operador');

CREATE TABLE public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);
GRANT SELECT, INSERT, DELETE ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role)
$$;
CREATE OR REPLACE FUNCTION public.is_staff(_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id)
$$;

CREATE POLICY "own roles or admin" ON public.user_roles FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "admin grants roles" ON public.user_roles FOR INSERT TO authenticated
  WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "admin revokes roles" ON public.user_roles FOR DELETE TO authenticated
  USING (public.has_role(auth.uid(), 'admin') AND user_id <> auth.uid());

CREATE OR REPLACE FUNCTION public.bootstrap_first_admin()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.user_roles WHERE role = 'admin') THEN
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'admin');
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER on_auth_user_created_bootstrap
  AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.bootstrap_first_admin();

CREATE TABLE public.citizens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ra text NOT NULL UNIQUE CHECK (char_length(ra) BETWEEN 2 AND 40),
  name text NOT NULL CHECK (char_length(name) BETWEEN 2 AND 120),
  status text NOT NULL DEFAULT 'ativo' CHECK (status IN ('ativo', 'bloqueado')),
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.citizens TO authenticated;
GRANT ALL ON public.citizens TO service_role;
ALTER TABLE public.citizens ENABLE ROW LEVEL SECURITY;
CREATE POLICY "staff read citizens" ON public.citizens FOR SELECT TO authenticated USING (public.is_staff(auth.uid()));
CREATE POLICY "staff add citizens" ON public.citizens FOR INSERT TO authenticated WITH CHECK (public.is_staff(auth.uid()));
CREATE POLICY "admin edit citizens" ON public.citizens FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin'));

CREATE TABLE public.stations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  location text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'inativa' CHECK (status IN ('ativa', 'inativa', 'manutencao')),
  last_seen_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.stations TO authenticated;
GRANT ALL ON public.stations TO service_role;
ALTER TABLE public.stations ENABLE ROW LEVEL SECURITY;
CREATE POLICY "staff read stations" ON public.stations FOR SELECT TO authenticated USING (public.is_staff(auth.uid()));
CREATE POLICY "admin insert stations" ON public.stations FOR INSERT TO authenticated WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "admin update stations" ON public.stations FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "admin delete stations" ON public.stations FOR DELETE TO authenticated USING (public.has_role(auth.uid(), 'admin'));

CREATE TABLE public.material_rules (
  category text PRIMARY KEY CHECK (category IN ('plastico','metal','vidro','papel','organico','outros')),
  destination text CHECK (destination IN ('seco','lava_seca','bloqueado')),
  points integer CHECK (points >= 0),
  price_per_kg numeric(10,2) CHECK (price_per_kg >= 0),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, UPDATE ON public.material_rules TO authenticated;
GRANT ALL ON public.material_rules TO service_role;
ALTER TABLE public.material_rules ENABLE ROW LEVEL SECURITY;
CREATE POLICY "staff read rules" ON public.material_rules FOR SELECT TO authenticated USING (public.is_staff(auth.uid()));
CREATE POLICY "admin edit rules" ON public.material_rules FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin'));
INSERT INTO public.material_rules (category) VALUES ('plastico'),('metal'),('vidro'),('papel'),('organico'),('outros');

CREATE TABLE public.discards (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  citizen_id uuid NOT NULL REFERENCES public.citizens(id),
  station_id uuid REFERENCES public.stations(id) ON DELETE SET NULL,
  category text NOT NULL CHECK (category IN ('plastico','metal','vidro','papel','organico','outros')),
  material text NOT NULL,
  confidence numeric(5,4) NOT NULL CHECK (confidence BETWEEN 0 AND 1),
  destination text NOT NULL CHECK (destination IN ('seco','lava_seca','bloqueado')),
  points integer NOT NULL DEFAULT 0,
  weight_kg numeric(10,3),
  status text NOT NULL CHECK (status IN ('confirmado','bloqueado')),
  operator_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX discards_created_idx ON public.discards (created_at DESC);
CREATE INDEX discards_citizen_idx ON public.discards (citizen_id);
GRANT SELECT ON public.discards TO authenticated;
GRANT ALL ON public.discards TO service_role;
ALTER TABLE public.discards ENABLE ROW LEVEL SECURITY;
CREATE POLICY "staff read discards" ON public.discards FOR SELECT TO authenticated USING (public.is_staff(auth.uid()));

CREATE OR REPLACE FUNCTION public.confirm_discard(
  _citizen_id uuid, _station_id uuid, _category text, _material text, _confidence numeric
) RETURNS public.discards LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE r public.material_rules; c public.citizens; d public.discards;
BEGIN
  IF NOT public.is_staff(auth.uid()) THEN RAISE EXCEPTION 'Sem permissão para registrar descartes'; END IF;
  SELECT * INTO c FROM public.citizens WHERE id = _citizen_id;
  IF c.id IS NULL THEN RAISE EXCEPTION 'Cidadão não encontrado'; END IF;
  IF c.status <> 'ativo' THEN RAISE EXCEPTION 'Conta do cidadão bloqueada'; END IF;
  SELECT * INTO r FROM public.material_rules WHERE category = _category;
  IF r.category IS NULL OR r.destination IS NULL OR r.points IS NULL THEN
    RAISE EXCEPTION 'Regra de descarte não configurada para esta categoria';
  END IF;
  INSERT INTO public.discards (citizen_id, station_id, category, material, confidence, destination, points, status, operator_id)
  VALUES (_citizen_id, _station_id, _category, left(_material, 120), _confidence, r.destination,
          CASE WHEN r.destination = 'bloqueado' THEN 0 ELSE r.points END,
          CASE WHEN r.destination = 'bloqueado' THEN 'bloqueado' ELSE 'confirmado' END,
          auth.uid())
  RETURNING * INTO d;
  RETURN d;
END $$;
REVOKE ALL ON FUNCTION public.confirm_discard(uuid, uuid, text, text, numeric) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.confirm_discard(uuid, uuid, text, text, numeric) TO authenticated;

CREATE VIEW public.citizen_balances WITH (security_invoker = on) AS
  SELECT c.id, c.ra, c.name, c.status, c.created_at,
         count(d.id)::int AS discard_count,
         coalesce(sum(d.points), 0)::int AS points
  FROM public.citizens c LEFT JOIN public.discards d ON d.citizen_id = c.id
  GROUP BY c.id;
GRANT SELECT ON public.citizen_balances TO authenticated;

CREATE TABLE public.telemetry_readings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  station_id uuid NOT NULL REFERENCES public.stations(id) ON DELETE CASCADE,
  compartment text NOT NULL CHECK (compartment IN ('seco','lava_seca','bloqueado')),
  fill_percent numeric(5,2) NOT NULL CHECK (fill_percent BETWEEN 0 AND 100),
  recorded_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX telemetry_station_idx ON public.telemetry_readings (station_id, recorded_at DESC);
GRANT SELECT ON public.telemetry_readings TO authenticated;
GRANT ALL ON public.telemetry_readings TO service_role;
ALTER TABLE public.telemetry_readings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "staff read telemetry" ON public.telemetry_readings FOR SELECT TO authenticated USING (public.is_staff(auth.uid()));

CREATE OR REPLACE FUNCTION public.touch_station_seen()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  UPDATE public.stations SET last_seen_at = NEW.recorded_at WHERE id = NEW.station_id AND (last_seen_at IS NULL OR last_seen_at < NEW.recorded_at);
  RETURN NEW;
END $$;
CREATE TRIGGER telemetry_touch_station AFTER INSERT ON public.telemetry_readings FOR EACH ROW EXECUTE FUNCTION public.touch_station_seen();

CREATE TABLE public.app_settings (
  id smallint PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  alert_threshold integer NOT NULL DEFAULT 70 CHECK (alert_threshold BETWEEN 1 AND 100),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, UPDATE ON public.app_settings TO authenticated;
GRANT ALL ON public.app_settings TO service_role;
ALTER TABLE public.app_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "staff read settings" ON public.app_settings FOR SELECT TO authenticated USING (public.is_staff(auth.uid()));
CREATE POLICY "admin edit settings" ON public.app_settings FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin'));
INSERT INTO public.app_settings (id) VALUES (1);