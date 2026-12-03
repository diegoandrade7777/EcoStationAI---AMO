import type { ReactNode } from "react";
import { Link, useNavigate, useRouteContext } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ScanLine,
  BarChart3,
  ShieldCheck,
  LogOut,
  Wifi,
  WifiOff,
  Volume2,
  VolumeX,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { useTotemStation } from "@/hooks/use-station";
import { isStationOnline } from "@/lib/ecostation";
import { toggleSoundEnabled, useSoundEnabled } from "@/lib/sound";
import { BrandLogo } from "@/components/ecostation/brand-logo";
import { NotificationBell } from "@/components/ecostation/notifications";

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
  const soundOn = useSoundEnabled();
  const station = useQuery({
    queryKey: ["station", stationId],
    enabled: !!stationId,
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
      <header className="sticky top-0 z-30 border-b border-primary-foreground/10 bg-forest text-primary-foreground shadow-lg shadow-forest/10">
        <div className="mx-auto grid h-[76px] max-w-[1500px] grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 px-3 sm:gap-4 sm:px-5 lg:flex">
          <Link
            to="/totem"
            aria-label="EcoStation AI — ir para o Totem"
            className="rounded-lg transition-opacity hover:opacity-90"
          >
            <BrandLogo className="h-14 w-[75px] sm:h-16 sm:w-[86px]" />
          </Link>
          <nav
            className="flex min-w-0 items-center justify-center gap-1 overflow-x-auto rounded-xl bg-primary-foreground/5 p-1 lg:flex-1"
            aria-label="Módulos"
          >
            {(ctx.isAdmin ? modules : modules.filter((m) => m.to === "/totem")).map((m) => (
              <Link
                key={m.to}
                to={m.to}
                className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-bold whitespace-nowrap text-primary-foreground/70 transition-all hover:bg-primary-foreground/10 hover:text-primary-foreground sm:px-3"
                activeProps={{
                  className:
                    "bg-lime text-lime-foreground shadow-sm hover:bg-lime hover:text-lime-foreground",
                }}
              >
                <m.icon className="size-4 shrink-0" />
                <span className="hidden md:inline">{m.label}</span>
              </Link>
            ))}
          </nav>
          <div className="flex shrink-0 items-center gap-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => toggleSoundEnabled()}
              aria-label={soundOn ? "Desativar som do totem" : "Ativar som do totem"}
              className="gap-1.5 border border-primary-foreground/15 bg-primary-foreground/5 text-[11px] font-semibold text-primary-foreground hover:bg-primary-foreground/15 hover:text-primary-foreground"
            >
              {soundOn ? (
                <Volume2 className="size-3.5 text-lime" />
              ) : (
                <VolumeX className="size-3.5 text-primary-foreground/60" />
              )}
              <span className="hidden sm:inline">
                {soundOn ? "Som ligado" : "Som desligado"}
              </span>
            </Button>
            <div
              className="hidden items-center gap-2 rounded-lg border border-primary-foreground/15 bg-primary-foreground/5 px-3 py-2 text-[11px] font-semibold xl:flex"
              title="Status da estação deste totem"
            >
              {online ? (
                <Wifi className="size-3.5 text-lime" />
              ) : (
                <WifiOff className="size-3.5 text-primary-foreground/50" />
              )}
              <span className="max-w-40 truncate">
                {!stationId
                  ? "Nenhuma estação"
                  : station.data
                    ? `${station.data.name} · ${online ? "conectada" : "sem sinal"}`
                    : "Estação…"}
              </span>
            </div>
            <div className="hidden items-center gap-2 border-l border-primary-foreground/15 pl-3 2xl:flex">
              <span className="grid size-8 shrink-0 place-items-center rounded-full bg-lime text-xs font-extrabold text-lime-foreground uppercase">
                {ctx.user.email.charAt(0) || "E"}
              </span>
              <div className="max-w-36 min-w-0 text-left text-[11px] leading-tight">
                <div className="truncate font-bold">{ctx.user.email}</div>
                <div className="mt-0.5 text-primary-foreground/60">
                  {ctx.isAdmin ? "Administrador" : ctx.roles.length ? "Operador" : "Cidadão"}
                </div>
              </div>
            </div>
            {ctx.roles.length > 0 && <NotificationBell isAdmin={ctx.isAdmin} />}
            <Button
              variant="ghost"
              size="icon"
              aria-label="Sair"
              className="text-primary-foreground/70 hover:bg-primary-foreground/10 hover:text-primary-foreground"
              onClick={signOut}
            >
              <LogOut />
            </Button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-[1500px] px-3 py-5 sm:px-5 sm:py-7">{children}</main>
    </div>
  );
}
