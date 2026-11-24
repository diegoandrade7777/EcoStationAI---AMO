import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowRight,
  Play,
  Leaf,
  ScanLine,
  Cpu,
  Radio,
  Award,
  Info,
  ShieldCheck,
  CircleX,
  Trash2,
  GitBranch,
  Droplets,
  Users,
  Unplug,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { SiteShell, ConversionBand } from "@/components/ecostation/site-shell";
import {
  PillarsSection,
  WorkflowSection,
  AudienceSection,
  DifferencesSection,
  EvolutionSection,
  TechnologySection,
} from "@/components/ecostation/sections";
import { pageHead } from "@/lib/ecostation-content";
import station from "@/assets/ecostation-concept.png.asset.json";

export const Route = createFileRoute("/")({
  head: () =>
    pageHead(
      "Reciclagem inteligente",
      "Conheça a EcoStation AI: inteligência artificial, automação e sustentabilidade para transformar a gestão de resíduos.",
    ),
  component: Index,
});
const capabilities = [
  { icon: ScanLine, title: "Visão computacional", sub: "Reconhecimento por IA" },
  { icon: Cpu, title: "Automação inteligente", sub: "Descarte orientado" },
  { icon: Radio, title: "Conectividade IoT", sub: "Monitoramento de estações" },
  { icon: Award, title: "EcoPoints", sub: "Incentivo à participação" },
];
const problems = [
  { icon: CircleX, text: "Descarte incorreto" },
  { icon: GitBranch, text: "Separação complexa" },
  { icon: Droplets, text: "Contaminação de materiais" },
  { icon: Trash2, text: "Falta de rastreabilidade" },
  { icon: Users, text: "Baixo engajamento" },
  { icon: Unplug, text: "Coleta sem monitoramento" },
];
function Index() {
  return (
    <SiteShell>
      <section className="hero">
        <img
          className="hero-image"
          src={station.url}
          alt="Visualização conceitual de uma estação inteligente de reciclagem com câmera e compartimentos"
          fetchPriority="high"
        />
        <div className="container-wide hero-content">
          <div className="eyebrow hero-tag">
            <Leaf size={13} /> Tecnologia a favor de um novo ciclo
          </div>
          <h1>
            Reciclagem inteligente.
            <br />
            Tecnologia que transforma resíduos em <span>oportunidades.</span>
          </h1>
          <p className="hero-sub">
            A EcoStation AI conecta inteligência artificial, automação e sustentabilidade para
            tornar o descarte de resíduos mais eficiente, rastreável e acessível.
          </p>
          <div className="hero-actions">
            <Button asChild variant="hero" size="lg" className="h-12 text-xs px-6">
              <Link to="/solucao">
                Conheça a solução <ArrowRight />
              </Link>
            </Button>
            <Button asChild variant="heroOutline" size="lg" className="h-12 text-xs px-6">
              <Link to="/demonstracao">
                <Play /> Explorar demonstração
              </Link>
            </Button>
          </div>
          <div className="hero-note">
            <ShieldCheck size={14} />
            <span>Projeto em desenvolvimento. Impacto real começa com transparência.</span>
          </div>
        </div>
        <div className="concept-label">
          <Info size={12} />
          Imagem conceitual · Estação em desenvolvimento
        </div>
      </section>
      <div className="bg-surface">
        <div className="container-wide capabilities">
          {capabilities.map((item) => (
            <div className="capability" key={item.title}>
              <item.icon />
              <div>
                <strong>{item.title}</strong>
                <small>{item.sub}</small>
              </div>
            </div>
          ))}
        </div>
      </div>
      <PillarsSection />
      <section className="section">
        <div className="container-wide problem-layout">
          <div>
            <div className="eyebrow">O desafio que nos move</div>
            <h2>Reciclar precisa ser mais simples. E mais inteligente.</h2>
            <p className="section-intro">
              O descarte correto ainda encontra barreiras no dia a dia. A EcoStation AI nasce para
              conectar orientação, tecnologia e responsabilidade ambiental.
            </p>
          </div>
          <div className="problem-list">
            {problems.map((item) => (
              <div key={item.text} className="problem-item">
                <item.icon />
                {item.text}
              </div>
            ))}
          </div>
        </div>
      </section>
      <WorkflowSection />
      <DifferencesSection />
      <AudienceSection />
      <TechnologySection />
      <EvolutionSection />
      <ConversionBand />
    </SiteShell>
  );
}
