import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

const tones = {
  totem: "bg-tech-soft text-tech",
  gestao: "bg-secondary text-primary",
  gestores: "bg-lime/25 text-forest",
} as const;

export function PageHeader({
  eyebrow,
  title,
  description,
  icon: Icon,
  tone,
  action,
}: {
  eyebrow: string;
  title: string;
  description: string;
  icon: LucideIcon;
  tone: keyof typeof tones;
  action?: ReactNode;
}) {
  return (
    <header className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 lg:flex lg:justify-between">
      <div className="flex min-w-0 items-center gap-3.5">
        <span
          className={cn(
            "hidden size-12 shrink-0 place-items-center rounded-xl border border-current/10 sm:grid",
            tones[tone],
          )}
        >
          <Icon className="size-5" strokeWidth={2.2} />
        </span>
        <div className="min-w-0">
          <div className="mb-1 text-[10px] font-extrabold tracking-[0.16em] text-muted-foreground uppercase">
            {eyebrow}
          </div>
          <h1 className="truncate text-2xl font-extrabold tracking-[-0.035em] text-forest sm:text-[1.7rem]">
            {title}
          </h1>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground sm:text-sm">
            {description}
          </p>
        </div>
      </div>
      {action && <div className="col-span-2 w-full min-w-0 lg:col-span-1 lg:w-auto">{action}</div>}
    </header>
  );
}
