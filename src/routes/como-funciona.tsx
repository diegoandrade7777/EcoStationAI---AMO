import { createFileRoute } from "@tanstack/react-router";
import { SiteShell, ConversionBand } from "@/components/ecostation/site-shell";
import { WorkflowSection } from "@/components/ecostation/sections";
import { pageHead } from "@/lib/ecostation-content";
export const Route = createFileRoute("/como-funciona")({
  head: () =>
    pageHead(
      "Como funciona",
      "Explore as oito etapas previstas para identificação, análise, direcionamento e acompanhamento de resíduos na EcoStation AI.",
    ),
  component: HowItWorks,
});
function HowItWorks() {
  return (
    <SiteShell>
      <div className="container-wide page-top">
        <div className="eyebrow">Uma jornada conectada</div>
        <h1 className="page-title">Cada etapa tem um propósito.</h1>
        <p>
          Conheça o fluxo operacional previsto, da identificação ao acompanhamento. A operação real
          depende de serviços conectados, regras oficiais e confirmação do cidadão.
        </p>
      </div>
      <WorkflowSection full />
      <ConversionBand />
    </SiteShell>
  );
}
