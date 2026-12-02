import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export function useStations() {
  return useQuery({
    queryKey: ["stations"],
    queryFn: async () => {
      const { data, error } = await supabase.from("stations").select("*").order("name");
      if (error) throw error;
      return data;
    },
  });
}

export function useEquipment() {
  return useQuery({
    queryKey: ["equipment"],
    queryFn: async () => {
      const { data, error } = await supabase.from("equipment").select("*").order("name");
      if (error) throw error;
      return data;
    },
  });
}

export function useSettings() {
  return useQuery({
    queryKey: ["settings"],
    queryFn: async () => {
      const { data, error } = await supabase.from("app_settings").select("*").eq("id", 1).maybeSingle();
      if (error) throw error;
      return data;
    },
  });
}

export function useLatest() {
  return useQuery({
    queryKey: ["latest-telemetry"],
    refetchInterval: 30000,
    queryFn: async () => {
      const { data, error } = await supabase.from("latest_telemetry").select("*");
      if (error) throw error;
      return data ?? [];
    },
  });
}

export function downloadFile(name: string, content: string, type = "text/csv;charset=utf-8") {
  const url = URL.createObjectURL(new Blob(["\ufeff" + content], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

/** Turn a database error into a short Portuguese message. */
export function dbError(e: { message?: string; code?: string } | null | undefined): string {
  if (!e) return "Erro desconhecido.";
  if (e.code === "23505") return "Já existe um registro com esses dados.";
  if (e.code === "42501") return "Você não tem permissão para esta ação.";
  if (e.code === "23514") return "Algum valor está fora do intervalo permitido.";
  return e.message ?? "Erro ao acessar o banco de dados.";
}
