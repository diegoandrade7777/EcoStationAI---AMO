import logo from "@/assets/ecostation-ai-logo.png.asset.json";
import { cn } from "@/lib/utils";

export function BrandLogo({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex shrink-0 overflow-hidden rounded-lg bg-logo", className)}>
      <img
        src={logo.url}
        alt="EcoStation AI"
        className="size-full object-contain"
        draggable={false}
      />
    </span>
  );
}
