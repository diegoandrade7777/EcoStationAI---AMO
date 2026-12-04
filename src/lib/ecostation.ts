export const CATEGORIES = [
  "plastico",
  "metal",
  "vidro",
  "papel",
  "organico",
  "reciclavel_sujo",
  "outros",
] as const;
export type Category = (typeof CATEGORIES)[number];
export const CATEGORY_LABEL: Record<Category, string> = {
  plastico: "Plástico",
  metal: "Metal",
  vidro: "Vidro",
  papel: "Papel",
  organico: "Orgânico",
  reciclavel_sujo: "Material reciclável sujo",
  outros: "Outros",
};
export const DESTINATIONS = [
  "seco",
  "lava_seca",
  "bloqueado",
  "nao_reciclavel",
  "vidro",
] as const;
export type Destination = (typeof DESTINATIONS)[number];
export const DESTINATION_LABEL: Record<Destination, string> = {
  seco: "Material reciclável", 
  lava_seca: "Hub Lava & Seca",
  bloqueado: "Orgânico",
  nao_reciclavel: "Material Não reciclável",
  vidro: "Vidro",
};

export const DEFAULT_DESTINATION_BY_CATEGORY: Record<Category, Destination> = {
  plastico: "seco",
  metal: "seco",
  papel: "seco",
  vidro: "vidro",
  reciclavel_sujo: "lava_seca",
  organico: "bloqueado",
  outros: "nao_reciclavel",
};
export const DEFAULT_WEIGHT_KG_BY_CATEGORY: Record<Category, number> = {
  plastico: 0.045,
  metal: 0.015,
  papel: 0.12,
  vidro: 0.35,
  reciclavel_sujo: 0.08,
  organico: 0.15,
  outros: 0.1,
};

export const DEFAULT_PRICE_PER_KG_BY_CATEGORY: Record<Category, number> = {
  plastico: 3.2,
  metal: 7.5,
  papel: 0.9,
  vidro: 0.45,
  reciclavel_sujo: 1.8,
  organico: 0.25,
  outros: 0,
};

export const DEFAULT_POINTS_BY_CATEGORY: Record<Category, number> = {
  plastico: 10,
  metal: 15,
  papel: 8,
  vidro: 12,
  reciclavel_sujo: 8,
  organico: 5,
  outros: 0,
};
/** Default occupancy alert threshold (percent); the live value lives in app_settings. */
export const DEFAULT_ALERT_THRESHOLD = 70;
/** A station counts as connected when it reported within this window. */
export const STATION_ONLINE_WINDOW_MS = 5 * 60 * 1000;

const CATEGORY_ALIASES: Record<string, Category> = {
  plastico: "plastico",
  plástico: "plastico",
  plastic: "plastico",
  metal: "metal",
  aluminio: "metal",
  alumínio: "metal",
  vidro: "vidro",
  glass: "vidro",
  papel: "papel",
  paper: "papel",
  papelao: "papel",
  papelão: "papel",
  cardboard: "papel",
  organico: "organico",
  orgânico: "organico",
  organic: "organico",
  reciclavel_sujo: "reciclavel_sujo",
  "reciclavel sujo": "reciclavel_sujo",
  "reciclável sujo": "reciclavel_sujo",
  "material reciclavel sujo": "reciclavel_sujo",
  "material reciclável sujo": "reciclavel_sujo",
  sujo: "reciclavel_sujo",
  dirty: "reciclavel_sujo",
  outros: "outros",
  other: "outros",
  others: "outros",
  trash: "outros",
};
export function normalizeCategory(value: unknown): Category | null {
  if (typeof value !== "string") return null;
  return CATEGORY_ALIASES[value.trim().toLowerCase()] ?? null;
}

export function isCategory(value: unknown): value is Category {
  return typeof value === "string" && (CATEGORIES as readonly string[]).includes(value);
}

/** Show only the last 3 characters of an ID/RA. */
export function maskRa(ra: string): string {
  if (ra.length <= 3) return "•".repeat(ra.length);
  return "•".repeat(Math.min(ra.length - 3, 6)) + ra.slice(-3);
}

export function isAlert(fillPercent: number, threshold: number): boolean {
  return fillPercent >= threshold;
}
/** Occupancy level >= this percent requires priority collection to prevent overflow. */
export const PRIORITY_OCCUPANCY_PERCENT = 90;
/** Bins within this many percentage points below the threshold are flagged as approaching the limit. */
export const APPROACHING_OFFSET_PERCENT = 15;

export type OccupancyLevel = "prioritaria" | "atingido" | "proximo" | "normal" | "sem_leitura";

export function occupancyLevel(
  fillPercent: number | null | undefined,
  threshold = DEFAULT_ALERT_THRESHOLD,
): OccupancyLevel {
  if (fillPercent == null || !Number.isFinite(fillPercent)) return "sem_leitura";
  if (fillPercent >= PRIORITY_OCCUPANCY_PERCENT) return "prioritaria";
  if (fillPercent >= threshold) return "atingido";
  if (fillPercent >= Math.max(0, threshold - APPROACHING_OFFSET_PERCENT)) return "proximo";
  return "normal";
}

export const OCCUPANCY_LABEL: Record<OccupancyLevel, string> = {
  prioritaria: "Coleta prioritária",
  atingido: "Limite atingido",
  proximo: "Próxima do limite",
  normal: "Normal",
  sem_leitura: "Sem sensor",
};

export function isStationOnline(lastSeen: string | null, now = Date.now()): boolean {
  if (!lastSeen) return false;
  return now - new Date(lastSeen).getTime() <= STATION_ONLINE_WINDOW_MS;
}

/** Revenue only exists when both a real weight and a configured price exist. */
export function revenue(weightKg: number | null, pricePerKg: number | null): number | null {
  if (weightKg == null || pricePerKg == null) return null;
  return Math.round(weightKg * pricePerKg * 100) / 100;
}

export const brl = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
export const num = (n: number, digits = 0) =>
  n.toLocaleString("pt-BR", { maximumFractionDigits: digits, minimumFractionDigits: digits });
export const dateTime = (iso: string) =>
  new Date(iso).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });

export function pageHead(title: string, description: string) {
  return {
    meta: [
      { title: `${title} | EcoStation AI` },
      { name: "description", content: description },
      { property: "og:title", content: `${title} | EcoStation AI` },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  };
}

export function toCsv(rows: Record<string, string | number | null>[]): string {
  if (rows.length === 0) return "";
  const headers = Object.keys(rows[0]!);
  const esc = (v: string | number | null) => {
    const s = v == null ? "" : String(v);
    return /[",;\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [
    headers.join(";"),
    ...rows.map((r) => headers.map((h) => esc(r[h] ?? null)).join(";")),
  ].join("\n");
}

export function categoryLabel(value: string): string {
  return isCategory(value) ? CATEGORY_LABEL[value] : value;
}

export const STATION_STATUS = ["ativa", "inativa", "manutencao"] as const;
export type StationStatus = (typeof STATION_STATUS)[number];
export const STATION_STATUS_LABEL: Record<string, string> = {
  ativa: "Ativa",
  inativa: "Inativa",
  manutencao: "Manutenção",
};

export const EQUIPMENT_STATUS = ["operacional", "manutencao", "defeito", "inativo"] as const;
export type EquipmentStatus = (typeof EQUIPMENT_STATUS)[number];
export const EQUIPMENT_STATUS_LABEL: Record<string, string> = {
  operacional: "Operacional",
  manutencao: "Em manutenção",
  defeito: "Com defeito",
  inativo: "Inativo",
};

/** Days ahead in which an upcoming maintenance already raises an alert. */
export const MAINTENANCE_WARNING_DAYS = 7;

/** An equipment needs attention when broken, in maintenance, or its next maintenance is due within the warning window. */
export function maintenanceAlert(
  status: string,
  nextMaintenance: string | null,
  now = new Date(),
): "defeito" | "manutencao" | "vencida" | "proxima" | null {
  if (status === "defeito") return "defeito";
  if (status === "manutencao") return "manutencao";
  if (status === "inativo" || !nextMaintenance) return null;
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const [y, m, d] = nextMaintenance.split("-").map(Number);
  const due = new Date(y ?? 0, (m ?? 1) - 1, d ?? 1).getTime();
  const days = Math.round((due - today) / 86400000);
  if (days < 0) return "vencida";
  if (days <= MAINTENANCE_WARNING_DAYS) return "proxima";
  return null;
}

export const PERIODS = ["hoje", "7d", "30d", "90d", "ano", "custom"] as const;
export type Period = (typeof PERIODS)[number];
export const PERIOD_LABEL: Record<Period, string> = {
  hoje: "Hoje",
  "7d": "Últimos 7 dias",
  "30d": "Últimos 30 dias",
  "90d": "Últimos 90 dias",
  ano: "Este ano",
  custom: "Período personalizado",
};

/** Inclusive start / exclusive end for a period filter. Custom dates are YYYY-MM-DD. */
export function periodRange(
  period: Period,
  now = new Date(),
  from?: string,
  to?: string,
): { start: Date; end: Date } {
  const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const today = startOfDay(now);
  const end = new Date(today.getTime() + 86400000);
  const back = (days: number) => new Date(today.getTime() - (days - 1) * 86400000);
  switch (period) {
    case "hoje":
      return { start: today, end };
    case "7d":
      return { start: back(7), end };
    case "30d":
      return { start: back(30), end };
    case "90d":
      return { start: back(90), end };
    case "ano":
      return { start: new Date(now.getFullYear(), 0, 1), end };
    case "custom": {
      const parse = (s: string | undefined, fb: Date) => {
        if (!s) return fb;
        const [y, m, d] = s.split("-").map(Number);
        return new Date(y ?? 0, (m ?? 1) - 1, d ?? 1);
      };
      const s = parse(from, back(30));
      const e = parse(to, today);
      return { start: s, end: new Date(e.getTime() + 86400000) };
    }
  }
}

/** The same-length window immediately before the given one, for period comparison. */
export function previousRange(r: { start: Date; end: Date }) {
  const len = r.end.getTime() - r.start.getTime();
  return { start: new Date(r.start.getTime() - len), end: r.start };
}

export function validCoords(lat: number | null, lng: number | null): boolean {
  return lat != null && lng != null && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;
}

export const dateOnly = (iso: string | null) =>
  iso ? new Date(iso.length === 10 ? iso + "T12:00:00" : iso).toLocaleDateString("pt-BR") : "—";

const SIMULATED_PROFILE_TERREO: Record<Destination, number> = {
  seco: 92,
  lava_seca: 76,
  vidro: 64,
  bloqueado: 42,
  nao_reciclavel: 58,
};

const SIMULATED_PROFILE_TESTE: Record<Destination, number> = {
  seco: 74,
  lava_seca: 91,
  vidro: 35,
  bloqueado: 61,
  nao_reciclavel: 48,
};

function normalizeSearch(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

export function simulatedSensorProfile(
  stationName: string,
  stationLocation?: string | null,
): Record<Destination, number> | null {
  const hay = normalizeSearch(`${stationName} ${stationLocation ?? ""}`);
  if (hay.includes("terreo")) return SIMULATED_PROFILE_TERREO;
  if (hay.includes("teste")) return SIMULATED_PROFILE_TESTE;
  return null;
}

