CREATE INDEX IF NOT EXISTS discards_station_created_idx ON public.discards(station_id, created_at DESC);
CREATE INDEX IF NOT EXISTS discards_created_idx ON public.discards(created_at DESC);

CREATE OR REPLACE FUNCTION public.esg_dashboard(_start timestamptz, _end timestamptz, _station_id uuid DEFAULT NULL, _timezone text DEFAULT 'America/Sao_Paulo')
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path = public AS $$
DECLARE result jsonb;
BEGIN
  IF NOT public.is_staff((select auth.uid())) THEN RAISE EXCEPTION 'Sem permissão para consultar indicadores'; END IF;
  IF _start IS NULL OR _end IS NULL OR _start >= _end THEN RAISE EXCEPTION 'Período inválido'; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_timezone_names WHERE name = _timezone) THEN RAISE EXCEPTION 'Fuso horário inválido'; END IF;
  WITH current_rows AS MATERIALIZED (
    SELECT * FROM public.discards WHERE created_at >= _start AND created_at < _end AND (_station_id IS NULL OR station_id = _station_id)
  ), previous_rows AS MATERIALIZED (
    SELECT * FROM public.discards WHERE created_at >= _start - (_end - _start) AND created_at < _start AND (_station_id IS NULL OR station_id = _station_id)
  ), totals AS (
    SELECT count(*) AS operations, count(*) FILTER (WHERE status = 'confirmado') AS recycled,
      coalesce(sum(points),0) AS points,
      sum(weight_kg) FILTER (WHERE status = 'confirmado') AS weight_kg,
      count(weight_kg) FILTER (WHERE status = 'confirmado') AS weighed,
      count(DISTINCT citizen_id) AS participants,
      count(*) FILTER (WHERE status = 'bloqueado') AS blocked
    FROM current_rows
  ), prev_totals AS (
    SELECT count(*) AS operations, count(*) FILTER (WHERE status = 'confirmado') AS recycled,
      coalesce(sum(points),0) AS points, sum(weight_kg) FILTER (WHERE status = 'confirmado') AS weight_kg,
      count(weight_kg) FILTER (WHERE status = 'confirmado') AS weighed,
      count(DISTINCT citizen_id) AS participants, count(*) FILTER (WHERE status = 'bloqueado') AS blocked
    FROM previous_rows
  ), categories AS (
    SELECT cat AS category, count(d.id) AS operations, count(d.id) FILTER (WHERE d.status='confirmado') AS collected,
      coalesce(sum(d.points),0) AS points,
      sum(d.weight_kg) FILTER (WHERE d.status='confirmado') AS weight_kg,
      count(d.weight_kg) FILTER (WHERE d.status='confirmado') AS weighed,
      r.price_per_kg
    FROM unnest(ARRAY['plastico','metal','vidro','papel','organico','outros']) AS cat
    LEFT JOIN current_rows d ON d.category=cat
    LEFT JOIN public.material_rules r ON r.category=cat GROUP BY cat,r.price_per_kg
  ), days AS (
    SELECT to_char(created_at AT TIME ZONE _timezone,'YYYY-MM-DD') AS period,
      count(*) AS operations, count(*) FILTER (WHERE status='confirmado') AS collected,
      coalesce(sum(points),0) AS points,
      sum(weight_kg) FILTER (WHERE status='confirmado') AS weight_kg
    FROM current_rows GROUP BY period ORDER BY period
  ), months AS (
    SELECT to_char(created_at AT TIME ZONE _timezone,'YYYY-MM') AS period,
      count(*) AS operations, count(*) FILTER (WHERE status='confirmado') AS collected,
      coalesce(sum(points),0) AS points,
      sum(weight_kg) FILTER (WHERE status='confirmado') AS weight_kg
    FROM current_rows GROUP BY period ORDER BY period
  ), destinations AS (
    SELECT destination, count(*) AS operations FROM current_rows GROUP BY destination ORDER BY destination
  ), performance AS (
    SELECT s.id,s.name,s.status,count(d.id) AS operations,
      count(d.id) FILTER (WHERE d.status='confirmado') AS collected,
      coalesce(sum(d.points),0) AS points,
      sum(d.weight_kg) FILTER (WHERE d.status='confirmado') AS weight_kg
    FROM public.stations s LEFT JOIN current_rows d ON d.station_id=s.id
    WHERE _station_id IS NULL OR s.id=_station_id GROUP BY s.id ORDER BY operations DESC,s.name
  ), ranking AS (
    SELECT c.id,c.name,c.ra,count(d.id) AS operations,coalesce(sum(d.points),0) AS points
    FROM current_rows d JOIN public.citizens c ON c.id=d.citizen_id GROUP BY c.id ORDER BY points DESC,operations DESC,c.name LIMIT 10
  ), recent AS (
    SELECT d.*, jsonb_build_object('name',c.name,'ra',c.ra) AS citizens, s.name AS station_name
    FROM current_rows d JOIN public.citizens c ON c.id=d.citizen_id LEFT JOIN public.stations s ON s.id=d.station_id
    ORDER BY d.created_at DESC,d.id LIMIT 50
  )
  SELECT jsonb_build_object(
    'totals',(SELECT to_jsonb(t) FROM totals t),
    'previous',(SELECT to_jsonb(p) FROM prev_totals p),
    'categories',coalesce((SELECT jsonb_agg(to_jsonb(c)) FROM categories c),'[]'::jsonb),
    'days',coalesce((SELECT jsonb_agg(to_jsonb(d)) FROM days d),'[]'::jsonb),
    'months',coalesce((SELECT jsonb_agg(to_jsonb(m)) FROM months m),'[]'::jsonb),
    'destinations',coalesce((SELECT jsonb_agg(to_jsonb(d)) FROM destinations d),'[]'::jsonb),
    'stations',coalesce((SELECT jsonb_agg(to_jsonb(s)) FROM performance s),'[]'::jsonb),
    'ranking',coalesce((SELECT jsonb_agg(to_jsonb(r)) FROM ranking r),'[]'::jsonb),
    'recent',coalesce((SELECT jsonb_agg(to_jsonb(r)) FROM recent r),'[]'::jsonb),
    'citizens_registered',(SELECT count(*) FROM public.citizens),
    'citizens_new',(SELECT count(*) FROM public.citizens WHERE created_at >= _start AND created_at < _end),
    'stations_registered',(SELECT count(*) FROM public.stations WHERE _station_id IS NULL OR id=_station_id),
    'stations_active',(SELECT count(*) FROM public.stations WHERE status='ativa' AND (_station_id IS NULL OR id=_station_id)),
    'stations_inactive',(SELECT count(*) FROM public.stations WHERE status='inativa' AND (_station_id IS NULL OR id=_station_id)),
    'stations_maintenance',(SELECT count(*) FROM public.stations WHERE status='manutencao' AND (_station_id IS NULL OR id=_station_id))
  ) INTO result;
  RETURN result;
END $$;
REVOKE EXECUTE ON FUNCTION public.esg_dashboard(timestamptz,timestamptz,uuid,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.esg_dashboard(timestamptz,timestamptz,uuid,text) TO authenticated,service_role;

CREATE OR REPLACE FUNCTION public.validate_management_data() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF length(trim(NEW.name))=0 THEN RAISE EXCEPTION 'Informe um nome válido'; END IF;
  IF TG_TABLE_NAME='stations' THEN
    IF (NEW.latitude IS NULL) <> (NEW.longitude IS NULL) THEN RAISE EXCEPTION 'Informe latitude e longitude juntas'; END IF;
  ELSIF TG_TABLE_NAME='equipment' THEN
    IF NEW.last_maintenance IS NOT NULL AND NEW.next_maintenance IS NOT NULL AND NEW.next_maintenance < NEW.last_maintenance THEN RAISE EXCEPTION 'A próxima manutenção deve ser posterior à última'; END IF;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER stations_validate BEFORE INSERT OR UPDATE ON public.stations FOR EACH ROW EXECUTE FUNCTION public.validate_management_data();
CREATE TRIGGER equipment_validate BEFORE INSERT OR UPDATE ON public.equipment FOR EACH ROW EXECUTE FUNCTION public.validate_management_data();