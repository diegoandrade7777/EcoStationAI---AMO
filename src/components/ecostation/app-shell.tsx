import type { ReactNode } from "react";
import { Link, useNavigate, useRouteContext } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Recycle, ScanLine, BarChart3, ShieldCheck, LogOut, Wifi, WifiOff } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { useTotemStation } from "@/hooks/use-station";
import { isStationOnline } from "@/lib/ecostation";

const modules = [
  { to: "/totem", label: "Totem", icon: ScanLine },
  { to: "/gestao", label: "Gestão e ESG", icon: BarChart3 },
  { to: "/gestores", label: "Área dos gestores", icon: ShieldCheck },
] as const;

export function AppShell({ children }: { children: ReactNode }) {
  const ctx = useRouteContext({ from: "/_authenticated" });
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [stationId] = useTotemStation();
  const station = useQuery({
    queryKey: ["station", stationId],
    enabled: !!stationId && ctx.roles.length > 0,
    refetchInterval: 30000,
    queryFn: async () =>
      (
        await supabase
          .from("stations")
          .select("name,last_seen_at")
          .eq("id", stationId!)
          .maybeSingle()
      ).data,
  });
  const online = isStationOnline(station.data?.last_seen_at ?? null);

  async function signOut() {
    await qc.cancelQueries();
    qc.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", search: { redirect: undefined }, replace: true });
  }

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-30 border-b bg-card/95 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-7xl items-center gap-4 px-4">
          <Link to="/totem" className="flex items-center gap-2 font-extrabold text-forest">
            <span className="grid size-8 place-items-center rounded-lg bg-primary text-primary-foreground">
              <Recycle className="size-4" />
            </span>
            <span className="hidden sm:inline">
              EcoStation <span className="text-primary">AI</span>
            </span>
          </Link>
          <nav className="flex flex-1 items-center gap-1 overflow-x-auto" aria-label="Módulos">
            {modules.map((m) => (
              <Link
                key={m.to}
                to={m.to}
                className="flex items-center gap-1.5 whitespace-nowrap rounded-md px-3 py-1.5 text-sm font-semibold text-muted-foreground hover:bg-accent hover:text-accent-foreground"
                activeProps={{ className: "bg-accent text-accent-foreground" }}
              >
                <m.icon className="size-4" /> <span className="hidden md:inline">{m.label}</span>
              </Link>
            ))}
          </nav>
          <div
            className="hidden items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold lg:flex"
            title="Status da estação deste totem"
          >
            {online ? (
              <Wifi className="size-3.5 text-primary" />
            ) : (
              <WifiOff className="size-3.5 text-muted-foreground" />
            )}
            {!stationId
              ? "Nenhuma estação"
              : station.data
                ? `${station.data.name} · ${online ? "conectada" : "sem sinal"}`
                : "Estação…"}
          </div>
          <div className="hidden text-right text-xs leading-tight sm:block">
            <div className="max-w-40 truncate font-semibold">{ctx.user.email}</div>
            <div className="text-muted-foreground">
              {ctx.isAdmin ? "Administrador" : ctx.roles.length ? "Operador" : "Sem permissão"}
            </div>
          </div>
          <Button variant="ghost" size="icon" aria-label="Sair" onClick={signOut}>
            <LogOut />
          </Button>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-4 py-5">{children}</main>
    </div>
  );
}
