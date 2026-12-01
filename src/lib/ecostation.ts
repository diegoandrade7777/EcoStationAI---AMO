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
