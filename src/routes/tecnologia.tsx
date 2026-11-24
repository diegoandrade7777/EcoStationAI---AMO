import { createFileRoute } from "@tanstack/react-router";
import { Info } from "lucide-react";
import { SiteShell, ConversionBand } from "@/components/ecostation/site-shell";
import { TechnologySection, EvolutionSection } from "@/components/ecostation/sections";
import { pageHead } from "@/lib/ecostation-content";
export const Route = createFileRoute("/tecnologia")({
  head: () =>
    pageHead(
      "Tecnologia",
      "Arquitetura prevista, visão computacional, YOLOv8 e integração IoT: conheça o estado técnico da EcoStation AI.",
    ),
  component: Technology,
});
function Technology() {
  return (
    <SiteShell>
      <div className="container-wide page-top">
        <div className="eyebrow">Tecnologia com transparência</div>
        <h1 className="page-title">Uma base para evoluir com segurança.</h1>
        <p>
          Visão computacional, regras de negócio e conectividade, desenvolvidas em etapas e sem
          substituir validação real por simulação.
        </p>
        <div className="notice">
          <Info />
          Reconhecimento por IA indisponível. O serviço Python, o modelo YOLOv8 e os sensores
          físicos ainda não estão conectados.
        </div>
      </div>
      <TechnologySection />
      <section className="section section-white">
        <div className="container-wide">
          <div className="eyebrow">Integrações previstas</div>
          <h2>Da captura ao registro.</h2>
          <div className="steps-grid">
            {[
              ["Captura de imagens", "Quatro fotografias, mediante permissão de acesso à câmera."],
              ["Processamento Python", "OpenCV e modelo YOLOv8 real, com integração via API REST."],
              ["Regras de descarte", "Critérios oficiais de confiança, destino e pontuação."],
              [
                "Gestão & IoT",
                "Registros protegidos, telemetria e indicadores com fontes documentadas.",
              ],
            ].map(([title, text], i) => (
              <article className="feature-card" key={title}>
                <span className="eyebrow">0{i + 1} · Planejado</span>
                <h3>{title}</h3>
                <p>{text}</p>
              </article>
            ))}
          </div>
        </div>
      </section>
      <EvolutionSection />
      <ConversionBand />
    </SiteShell>
  );
}
