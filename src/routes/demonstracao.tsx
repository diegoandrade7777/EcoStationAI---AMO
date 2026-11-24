import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { ArrowRight, RotateCcw, Info, Unplug, Recycle, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SiteShell } from "@/components/ecostation/site-shell";
import { pageHead } from "@/lib/ecostation-content";
import station from "@/assets/ecostation-concept.png.asset.json";
export const Route = createFileRoute("/demonstracao")({
  head: () =>
    pageHead(
      "Demonstração interativa",
      "Explore um fluxo ilustrativo da EcoStation AI, separado de operações reais, sem gerar registros ou pontos.",
    ),
  component: Demo,
});
const stages = [
  {
    title: "Apresente o material",
    text: "Exemplo ilustrativo: uma garrafa PET vazia. Nenhuma câmera ou serviço de IA é usado nesta demonstração.",
  },
  {
    title: "Captura das imagens",
    text: "Na operação conectada, a câmera captura quatro fotografias com sua permissão. Aqui, apenas avançamos pelo fluxo ilustrativo.",
  },
  {
    title: "Classificação do material",
    text: "Categoria do exemplo: plástico, previamente identificada. Não é um resultado de IA e nenhuma confiança foi calculada.",
  },
  {
    title: "Condições e destino",
    text: "Um material aceito pelas regras oficiais seria direcionado ao compartimento apropriado. As regras ainda não estão configuradas.",
  },
  {
    title: "Jornada explorada",
    text: "Na operação real, a confirmação precede o registro e a pontuação no servidor. Esta demonstração terminou sem registrar descarte ou gerar EcoPoints.",
  },
];
function Demo() {
  const [mode, setMode] = useState<"demo" | "connected">("demo");
  const [step, setStep] = useState(0);
  const stage = stages[step];
  return (
    <SiteShell>
      <div className="container-wide">
        <div className="page-top">
          <div className="eyebrow">Explore um novo ciclo</div>
          <h1 className="page-title">Da ideia à experiência.</h1>
          <p>
            Conheça a jornada da EcoStation AI em um exemplo claramente ilustrativo, sem criar
            operações ou pontos reais.
          </p>
        </div>
        <div className="segmented" aria-label="Modo da demonstração">
          <Button
            variant={mode === "demo" ? "selected" : "ghost"}
            onClick={() => setMode("demo")}
            aria-pressed={mode === "demo"}
            className="text-xs"
          >
            Demonstração interativa
          </Button>
          <Button
            variant={mode === "connected" ? "selected" : "ghost"}
            onClick={() => setMode("connected")}
            aria-pressed={mode === "connected"}
            className="text-xs"
          >
            Operação conectada
          </Button>
        </div>
        <div className="demo-layout">
          <div className="demo-visual">
            <img src={station.url} alt="Visualização conceitual da estação EcoStation AI" />
            <div className="demo-visual-caption">
              <Info size={15} />
              Imagem conceitual · Não representa equipamento conectado ou comercializado.
            </div>
          </div>
          <div>
            {mode === "demo" ? (
              <>
                <div className="notice">
                  <Info />
                  Modo de demonstração. Sem análise real, registros operacionais ou EcoPoints.
                </div>
                <div className="demo-example">
                  <div className="icon-tile">
                    <Recycle />
                  </div>
                  <div>
                    <strong className="text-sm">Garrafa PET vazia</strong>
                    <p className="body-copy m-0">
                      Material previamente identificado · Exemplo ilustrativo
                    </p>
                  </div>
                </div>
                <div className="demo-progress" aria-label={`Etapa ${step + 1} de ${stages.length}`}>
                  {stages.map((item, i) => (
                    <span key={item.title} className={i <= step ? "complete" : ""} />
                  ))}
                </div>
                <div className="demo-stage" aria-live="polite">
                  <div className="eyebrow mb-3">Etapa {String(step + 1).padStart(2, "0")} / 05</div>
                  <h3>{stage?.title}</h3>
                  <p className="body-copy">{stage?.text}</p>
                </div>
                <div className="flex items-center gap-3 mt-5">
                  {step < stages.length - 1 ? (
                    <Button variant="hero" onClick={() => setStep((s) => s + 1)}>
                      Próxima etapa <ArrowRight />
                    </Button>
                  ) : (
                    <span className="text-primary flex items-center gap-2 text-xs">
                      <CheckCircle2 size={16} />
                      Demonstração concluída
                    </span>
                  )}
                  <Button
                    variant="outline"
                    onClick={() => setStep(0)}
                    aria-label="Reiniciar demonstração"
                    title="Reiniciar demonstração"
                  >
                    <RotateCcw />
                    Reiniciar
                  </Button>
                </div>
              </>
            ) : (
              <div className="empty-state">
                <Unplug />
                <h2>Aguardando integração.</h2>
                <p>
                  Reconhecimento por IA indisponível. Conecte o serviço de processamento para
                  iniciar uma análise real. Nenhuma estação ou sensor está conectado.
                </p>
                <Button variant="outline" onClick={() => setMode("demo")}>
                  Voltar à demonstração
                </Button>
              </div>
            )}
          </div>
        </div>
      </div>
    </SiteShell>
  );
}
