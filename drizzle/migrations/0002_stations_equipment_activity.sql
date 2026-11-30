ALTER TABLE public.stations
  ADD COLUMN address text NOT NULL DEFAULT '',
  ADD COLUMN latitude numeric,
  ADD COLUMN longitude numeric,
  ADD COLUMN responsible text NOT NULL DEFAULT '',
  ADD COLUMN description text NOT NULL DEFAULT '',
  ADD CONSTRAINT stations_lat_range CHECK (latitude IS NULL OR latitude BETWEEN -90 AND 90),
  ADD CONSTRAINT stations_lng_range CHECK (longitude IS NULL OR longitude BETWEEN -180 AND 180);

CREATE OR REPLACE FUNCTION public.guard_station_delete() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.discards WHERE station_id = OLD.id) OR EXISTS (SELECT 1 FROM public.telemetry_readings WHERE station_id = OLD.id) THEN
    RAISE EXCEPTION 'Esta estação possui descartes ou leituras registrados. Desative-a para preservar o histórico.';
  END IF;
  RETURN OLD;
END $$;
CREATE TRIGGER stations_guard_delete BEFORE DELETE ON public.stations FOR EACH ROW EXECUTE FUNCTION public.guard_station_delete();

CREATE TABLE public.equipment (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  station_id uuid NOT NULL REFERENCES public.stations(id) ON DELETE CASCADE,
  name text NOT NULL,
  identifier text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'operacional' CHECK (status IN ('operacional','manutencao','defeito','inativo')),
  last_maintenance date,
  next_maintenance date,
  notes text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.equipment TO authenticated;
GRANT ALL ON public.equipment TO service_role;
ALTER TABLE public.equipment ENABLE ROW LEVEL SECURITY;
CREATE INDEX equipment_station_id_idx ON public.equipment(station_id);
CREATE POLICY "staff read equipment" ON public.equipment FOR SELECT TO authenticated USING ((select public.is_staff((select auth.uid()))));
CREATE POLICY "admin insert equipment" ON public.equipment FOR INSERT TO authenticated WITH CHECK ((select public.has_role((select auth.uid()), 'admin')));
CREATE POLICY "admin update equipment" ON public.equipment FOR UPDATE TO authenticated USING ((select public.has_role((select auth.uid()), 'admin')));
CREATE POLICY "admin delete equipment" ON public.equipment FOR DELETE TO authenticated USING ((select public.has_role((select auth.uid()), 'admin')));

ALTER TABLE public.material_rules ADD COLUMN active boolean NOT NULL DEFAULT true;
GRANT INSERT, DELETE ON public.material_rules TO authenticated;
CREATE POLICY "admin insert rules" ON public.material_rules FOR INSERT TO authenticated WITH CHECK ((select public.has_role((select auth.uid()), 'admin')));
CREATE POLICY "admin delete rules" ON public.material_rules FOR DELETE TO authenticated USING ((select public.has_role((select auth.uid()), 'admin')));
CREATE OR REPLACE FUNCTION public.guard_rule_delete() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.discards WHERE category = OLD.category) THEN
    RAISE EXCEPTION 'Esta regra já possui descartes registrados. Desative-a para preservar o histórico.';
  END IF;
  RETURN OLD;
END $$;
CREATE TRIGGER rules_guard_delete BEFORE DELETE ON public.material_rules FOR EACH ROW EXECUTE FUNCTION public.guard_rule_delete();

CREATE OR REPLACE FUNCTION public.confirm_discard(_citizen_id uuid, _station_id uuid, _category text, _material text, _confidence numeric)
 RETURNS discards LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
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
  IF NOT r.active THEN RAISE EXCEPTION 'Regra de descarte desativada para esta categoria'; END IF;
  INSERT INTO public.discards (citizen_id, station_id, category, material, confidence, destination, points, status, operator_id)
  VALUES (_citizen_id, _station_id, _category, left(_material, 120), _confidence, r.destination,
          CASE WHEN r.destination = 'bloqueado' THEN 0 ELSE r.points END,
          CASE WHEN r.destination = 'bloqueado' THEN 'bloqueado' ELSE 'confirmado' END,
          auth.uid())
  RETURNING * INTO d;
  RETURN d;
END $function$;

CREATE TABLE public.activity_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id uuid,
  actor_email text,
  action text NOT NULL,
  table_name text NOT NULL,
  record_id text,
  before_data jsonb,
  after_data jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.activity_log TO authenticated;
GRANT ALL ON public.activity_log TO service_role;
ALTER TABLE public.activity_log ENABLE ROW LEVEL SECURITY;
CREATE INDEX activity_log_created_idx ON public.activity_log(created_at DESC);
CREATE POLICY "admin read activity" ON public.activity_log FOR SELECT TO authenticated USING ((select public.has_role((select auth.uid()), 'admin')));

CREATE OR REPLACE FUNCTION public.log_activity() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE rec jsonb;
BEGIN
  rec := CASE WHEN TG_OP = 'DELETE' THEN to_jsonb(OLD) ELSE to_jsonb(NEW) END;
  INSERT INTO public.activity_log(actor_id, actor_email, action, table_name, record_id, before_data, after_data)
  VALUES (auth.uid(), auth.jwt() ->> 'email', TG_OP, TG_TABLE_NAME,
    COALESCE(rec->>'id', rec->>'category', rec->>'user_id'),
    CASE WHEN TG_OP IN ('UPDATE','DELETE') THEN to_jsonb(OLD) END,
    CASE WHEN TG_OP IN ('INSERT','UPDATE') THEN to_jsonb(NEW) END);
  RETURN NULL;
END $$;
REVOKE EXECUTE ON FUNCTION public.log_activity() FROM public, anon;
CREATE TRIGGER log_stations AFTER INSERT OR UPDATE OR DELETE ON public.stations FOR EACH ROW WHEN (auth.uid() IS NOT NULL) EXECUTE FUNCTION public.log_activity();
CREATE TRIGGER log_equipment AFTER INSERT OR UPDATE OR DELETE ON public.equipment FOR EACH ROW EXECUTE FUNCTION public.log_activity();
CREATE TRIGGER log_rules AFTER INSERT OR UPDATE OR DELETE ON public.material_rules FOR EACH ROW EXECUTE FUNCTION public.log_activity();
CREATE TRIGGER log_citizens AFTER INSERT OR UPDATE OR DELETE ON public.citizens FOR EACH ROW EXECUTE FUNCTION public.log_activity();
CREATE TRIGGER log_roles AFTER INSERT OR DELETE ON public.user_roles FOR EACH ROW EXECUTE FUNCTION public.log_activity();
CREATE TRIGGER log_settings AFTER UPDATE ON public.app_settings FOR EACH ROW EXECUTE FUNCTION public.log_activity();