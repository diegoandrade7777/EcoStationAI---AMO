import { useEffect, useState } from "react";
const KEY = "ecostation.totemStation";
export function useTotemStation() {
  const [id, setId] = useState<string | null>(null);
  useEffect(() => {
    setId(localStorage.getItem(KEY));
    const on = () => setId(localStorage.getItem(KEY));
    window.addEventListener("ecostation-station", on);
    return () => window.removeEventListener("ecostation-station", on);
  }, []);
  const update = (v: string | null) => {
    if (v) localStorage.setItem(KEY, v);
    else localStorage.removeItem(KEY);
    window.dispatchEvent(new Event("ecostation-station"));
  };
  return [id, update] as const;
}
