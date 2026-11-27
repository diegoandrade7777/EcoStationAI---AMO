export const CATEGORIES = ["plastico", "metal", "vidro", "papel", "organico", "outros"] as const;
export type Category = (typeof CATEGORIES)[number];
export const CATEGORY_LABEL: Record<Category, string> = {
  plastico: "Plástico",
  metal: "Metal",
  vidro: "Vidro",
  papel: "Papel",
  organico: "Orgânico",
  outros: "Outros",
};
export const DESTINATIONS = ["seco", "lava_seca", "bloqueado"] as const;
export type Destination = (typeof DESTINATIONS)[number];
export const DESTINATION_LABEL: Record<Destination, string> = {
  seco: "Compartimento seco",
  lava_seca: "Hub Lava & Seca",
  bloqueado: "Material bloqueado",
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
