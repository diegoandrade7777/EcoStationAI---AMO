CREATE VIEW public.category_stats WITH (security_invoker = on) AS
  SELECT r.category, r.destination, r.points AS rule_points, r.price_per_kg,
         count(d.id)::int AS discard_count,
         coalesce(sum(d.points), 0)::int AS points,
         sum(d.weight_kg) AS weight_kg,
         count(d.id) FILTER (WHERE d.destination = 'lava_seca')::int AS lava_seca_count,
         count(d.id) FILTER (WHERE d.destination = 'seco')::int AS seco_count,
         count(d.id) FILTER (WHERE d.destination = 'bloqueado')::int AS bloqueado_count
  FROM public.material_rules r LEFT JOIN public.discards d ON d.category = r.category
  GROUP BY r.category;
GRANT SELECT ON public.category_stats TO authenticated;

CREATE VIEW public.latest_telemetry WITH (security_invoker = on) AS
  SELECT DISTINCT ON (station_id, compartment) id, station_id, compartment, fill_percent, recorded_at
  FROM public.telemetry_readings
  ORDER BY station_id, compartment, recorded_at DESC;
GRANT SELECT ON public.latest_telemetry TO authenticated;