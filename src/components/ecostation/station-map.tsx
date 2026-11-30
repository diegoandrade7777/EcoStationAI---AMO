import { useEffect, useRef } from "react";
import "leaflet/dist/leaflet.css";
import { STATION_STATUS_LABEL, validCoords } from "@/lib/ecostation";

export type MapStation = {
  id: string;
  name: string;
  status: string;
  latitude: number | null;
  longitude: number | null;
};

/** Real coordinates only; stations without coordinates are not drawn. */
export function StationMap({
  stations,
  onSelect,
  pickMode,
  onPick,
  className = "h-[420px]",
}: {
  stations: MapStation[];
  onSelect?: (id: string) => void;
  pickMode?: boolean;
  onPick?: (lat: number, lng: number) => void;
  className?: string;
}) {
  const el = useRef<HTMLDivElement>(null);
  const mapRef = useRef<import("leaflet").Map | null>(null);
  const layerRef = useRef<import("leaflet").LayerGroup | null>(null);
  const cb = useRef({ onSelect, onPick, pickMode });
  cb.current = { onSelect, onPick, pickMode };

  useEffect(() => {
    let cancelled = false;
    void import("leaflet").then((L) => {
      if (cancelled || !el.current || mapRef.current) return;
      const map = L.map(el.current, { scrollWheelZoom: false }).setView([-15.78, -47.93], 4);
      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: "© OpenStreetMap",
        maxZoom: 19,
      }).addTo(map);
      map.on("click", (e) => {
        if (cb.current.pickMode) cb.current.onPick?.(e.latlng.lat, e.latlng.lng);
      });
      mapRef.current = map;
      layerRef.current = L.layerGroup().addTo(map);
      draw(L);
    });
    return () => {
      cancelled = true;
      mapRef.current?.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function draw(L: typeof import("leaflet")) {
    const map = mapRef.current;
    const layer = layerRef.current;
    if (!map || !layer) return;
    layer.clearLayers();
    const css = getComputedStyle(document.documentElement);
    const color = (s: string) =>
      css.getPropertyValue(
        s === "ativa" ? "--primary" : s === "manutencao" ? "--warning" : "--muted-foreground",
      );
    const pts: [number, number][] = [];
    for (const s of stations) {
      if (!validCoords(s.latitude, s.longitude)) continue;
      const ll: [number, number] = [s.latitude!, s.longitude!];
      pts.push(ll);
      const m = L.circleMarker(ll, {
        radius: 10,
        color: color(s.status),
        fillColor: color(s.status),
        fillOpacity: s.status === "ativa" ? 0.85 : 0.45,
        weight: 2,
      }).addTo(layer);
      m.bindTooltip(`${s.name} · ${STATION_STATUS_LABEL[s.status] ?? s.status}`);
      m.on("click", () => cb.current.onSelect?.(s.id));
    }
    if (pts.length === 1) map.setView(pts[0]!, 15);
    else if (pts.length > 1) map.fitBounds(pts, { padding: [40, 40], maxZoom: 15 });
  }

  useEffect(() => {
    void import("leaflet").then((L) => draw(L));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stations]);

  return (
    <div
      ref={el}
      className={`${className} w-full overflow-hidden rounded-xl border ${pickMode ? "cursor-crosshair" : ""}`}
      role="region"
      aria-label="Mapa das estações"
    />
  );
}
