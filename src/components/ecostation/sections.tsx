import { Link } from "@tanstack/react-router";
import { ArrowRight, Clock3, Check, Info } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  pillars,
  steps,
  audiences,
  differences,
  future,
  technologies,
} from "@/lib/ecostation-content";
export function PillarsSection() {
  return (
    <section className="section section-white">
      <div className="container-wide">
        <div className="section-head">
          <div>
            <div className="eyebrow">Uma solução. Múltiplas conexões.</div>
            <h2>Mais inteligência em cada descarte.</h2>
          </div>
          <p className="section-intro">
            Da identificação à gestão, uma proposta integrada para conectar pessoas, materiais e
            decisões.
          </p>
        </div>
        <div className="feature-grid">
          {pillars.map((item) => (
            <article className="feature-card" key={item.title}>
              <div className={`icon-tile ${item.color}`}>
                <item.icon size={22} />
              </div>
              <h3>{item.title}</h3>
              <p>{item.text}</p>
              <span className="status-label">
                <Clock3 />
                {item.status}
              </span>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
export function WorkflowSection({ full = false }: { full?: boolean }) {
  return (
    <section className="section workflow">
      <div className="container-wide">
        <div className="section-head">
          <div>
            <div className="eyebrow">Do resíduo à oportunidade</div>
            <h2>Um fluxo pensado para fazer sentido.</h2>
          </div>
          <div>
            <p className="section-intro">
              Uma jornada de descarte orientado. As etapas operacionais dependem das integrações e
              regras oficiais.
            </p>
            {!full && (
              <Button asChild variant="link" className="text-lime p-0">
                <Link to="/como-funciona">
                  Conheça todas as etapas <ArrowRight />
                </Link>
              </Button>
            )}
          </div>
        </div>
        <div className="steps-grid">
          {(full ? steps : [steps[0], steps[2], steps[4], steps[6]]).map(
            (item, i) =>
              item && (
                <article className="step-item" key={item.title}>
                  <div className="step-number">
                    <span>{String(full ? i + 1 : [1, 3, 5, 7][i]).padStart(2, "0")}</span>
                    <item.icon />
                  </div>
                  <h3>{item.title}</h3>
                  <p>{item.text}</p>
                </article>
              ),
          )}
        </div>
      </div>
    </section>
  );
}
export function AudienceSection() {
  return (
    <section className="section section-white">
      <div className="container-wide">
        <div className="section-head">
          <div>
            <div className="eyebrow">Sustentabilidade em diferentes espaços</div>
            <h2>
              Onde há pessoas, há potencial
              <br />
              para transformar.
            </h2>
          </div>
          <p className="section-intro">
            Uma solução pensada para organizações que buscam evoluir a forma de cuidar dos seus
            resíduos.
          </p>
        </div>
        <div className="audience-grid">
          {audiences.map((item) => (
            <article key={item.title} className="audience-item">
              <item.icon />
              <div>
                <h3>{item.title}</h3>
                <p>{item.text}</p>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
export function EvolutionSection() {
  return (
    <section className="section">
      <div className="container-wide">
        <div className="section-head">
          <div>
            <div className="eyebrow">Construindo o próximo passo</div>
            <h2>Uma visão de futuro conectada.</h2>
          </div>
          <p className="section-intro">
            A evolução acontece em etapas, com validação técnica e responsabilidade em cada
            integração.
          </p>
        </div>
        <ul className="future-list">
          {future.map((text) => (
            <li key={text}>
              <Check />
              {text}
              <span className="text-xs text-muted-foreground">· Planejado</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
export function DifferencesSection() {
  return (
    <section className="section">
      <div className="container-wide">
        <div className="eyebrow">O que torna a proposta diferente</div>
        <h2>Tecnologia com propósito.</h2>
        <div className="feature-grid mt-8">
          {differences.map((item) => (
            <article className="feature-card" key={item.title}>
              <div className="icon-tile">
                <item.icon size={22} />
              </div>
              <h3>{item.title}</h3>
              <p>{item.text}</p>
              <span className="status-label">
                <Clock3 />
                Funcionalidade planejada / conceitual
              </span>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
export function TechnologySection() {
  return (
    <section className="section">
      <div className="container-wide">
        <div className="eyebrow">Base tecnológica</div>
        <h2>Inteligência, visão e conexão.</h2>
        <p className="section-intro">
          Uma arquitetura em evolução para conectar processamento de imagens, regras operacionais e
          gestão de resíduos.
        </p>
        <div className="technology-row">
          {technologies.map((tech) => (
            <span key={tech} className="tech-label">
              {tech}
            </span>
          ))}
        </div>
        <p className="body-copy flex gap-2 items-center">
          <Info size={14} />
          Tecnologias previstas no projeto. Integração em produção ainda não implementada.
        </p>
      </div>
    </section>
  );
}
