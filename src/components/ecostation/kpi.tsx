import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

const kpiTones = {
  green: "bg-secondary text-primary",
  lime: "bg-lime/25 text-forest",
  tech: "bg-tech-soft text-tech",
  orange: "bg-warning-soft text-warning-foreground",
} as const;

export type KpiTone = keyof typeof kpiTones;

export function Kpi({
  icon: Icon,
  label,
  value,
  hint,
  tone = "green",
}: {
  icon: LucideIcon;
  label: string;
  value: string;
  hint?: string | undefined;
  tone?: KpiTone;
}) {
  return (
    <div className="panel group relative flex items-center gap-3 overflow-hidden p-4 transition-transform duration-200 hover:-translate-y-0.5">
      <span
        className={cn(
          "grid size-11 shrink-0 place-items-center rounded-xl transition-transform duration-200 group-hover:scale-105",
          kpiTones[tone],
        )}
      >
        <Icon className="size-5" strokeWidth={2.1} />
      </span>
      <div className="min-w-0">
        <div className="text-[11px] font-bold tracking-wide text-muted-foreground uppercase">
          {label}
        </div>
        <div className="mt-0.5 text-2xl font-extrabold tracking-[-0.04em] text-forest tabular-nums">
          {value}
        </div>
        {hint && <div className="truncate text-[11px] text-muted-foreground">{hint}</div>}
      </div>
      <span className="absolute inset-y-4 right-0 w-0.5 rounded-full bg-current/10" />
    </div>
  );
}

const panelTones = {
  default: "bg-muted/55",
  green: "bg-secondary/65",
  tech: "bg-tech-soft/75",
  lime: "bg-lime/12",
  warning: "bg-warning-soft",
} as const;

export function Panel({
  title,
  action,
  children,
  className = "",
  icon: Icon,
  tone = "default",
  contentClassName = "p-4",
}: {
  title: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  icon?: LucideIcon;
  tone?: keyof typeof panelTones;
  contentClassName?: string;
}) {
  return (
    <section className={cn("panel overflow-hidden", className)}>
      <div
        className={cn(
          "flex flex-col items-stretch gap-3 border-b px-4 py-3 sm:grid sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center",
          panelTones[tone],
        )}
      >
        <div className="flex min-w-0 items-center gap-2">
          {Icon && <Icon className="size-4 shrink-0 text-primary" strokeWidth={2.2} />}
          <h2 className="panel-title truncate">{title}</h2>
        </div>
        {action}
      </div>
      <div className={contentClassName}>{children}</div>
    </section>
  );
}
export function Empty({ children }: { children: ReactNode }) {
  return (
    <div className="my-2 rounded-xl border border-dashed bg-muted/35 px-4 py-8 text-center text-sm text-muted-foreground">
      {children}
    </div>
  );
}
