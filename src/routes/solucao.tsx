import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, Info } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SiteShell, ConversionBand } from "@/components/ecostation/site-shell";
import {
  PillarsSection,
  DifferencesSection,
  AudienceSection,
} from "@/components/ecostation/sections";
import { pageHead } from "@/lib/ecostation-content";
import station from "@/assets/ecostation-concept.png.asset.json";
export const Route = createFileRoute("/solucao")({
  head: () =>
    pageHead(
      "A solução",
      "Conheça os pilares da EcoStation AI, uma proposta integrada de reciclagem inteligente para organizações.",
    ),
  component: Solution,
});
function Solution() {
  return (
    <SiteShell>
      <div className="container-wide">
        <div className="page-top">
          <div className="eyebrow">Smart Reciclagem em Etapas</div>
          <h1 className="page-title">
            EcoStation AI.
            <br />
            Um novo ciclo para seus resíduos.
          </h1>
          <p>
            Uma proposta que conecta inteligência artificial, visão computacional, automação e
            sustentabilidade em uma jornada de descarte orientado.
          </p>
        </div>
        <div className="split-layout">
          <div>
            <h2 className="text-2xl font-bold mb-5">Do material à decisão.</h2>
            <p className="body-copy">
              O cidadão apresenta o resíduo à câmera. O fluxo previsto identifica o material,
              verifica condições de aceitação, determina o destino e registra a operação. A
              pontuação só poderá ser atribuída após a configuração de regras oficiais.
            </p>
            <div className="notice my-6">
              <Info />A estação é conceitual. Reconhecimento real, automação, sensores e registros
              operacionais aguardam integração.
            </div>
            <Button asChild variant="hero">
              <Link to="/demonstracao">
                Explorar demonstração <ArrowRight />
              </Link>
            </Button>
          </div>
          <div>
            <img
              className="station-image"
              src={station.url}
              alt="Proposta conceitual da EcoStation AI"
            />
            <p className="body-copy mt-2">
              Visualização conceitual — não representa equipamento já comercializado.
            </p>
          </div>
        </div>
      </div>
      <PillarsSection />
      <DifferencesSection />
      <AudienceSection />
      <ConversionBand />
    </SiteShell>
  );
}
