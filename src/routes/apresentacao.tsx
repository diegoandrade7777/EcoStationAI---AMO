import { createFileRoute } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { Info, Mail, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SiteShell } from "@/components/ecostation/site-shell";
import { pageHead } from "@/lib/ecostation-content";
export const Route = createFileRoute("/apresentacao")({
  head: () =>
    pageHead(
      "Solicitar apresentação",
      "Converse sobre o potencial da EcoStation AI para empresas, universidades, condomínios e organizações.",
    ),
  component: Presentation,
});
function Presentation() {
  const [attempted, setAttempted] = useState(false);
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAttempted(true);
  }
  return (
    <SiteShell>
      <div className="container-wide">
        <div className="page-top">
          <div className="eyebrow">Vamos conversar</div>
          <h1 className="page-title">Solicite uma apresentação.</h1>
          <p>Conheça a proposta da EcoStation AI e as possibilidades para sua organização.</p>
        </div>
        <div className="split-layout">
          <div>
            <div className="icon-tile mb-6">
              <Mail />
            </div>
            <h2 className="text-2xl font-bold mb-4">
              O próximo ciclo começa
              <br />
              com uma conversa.
            </h2>
            <p className="body-copy mb-6">
              Empresas, instituições de ensino, condomínios e operadores de reciclagem podem
              explorar a proposta e suas etapas de desenvolvimento.
            </p>
            <div className="notice">
              <Info />
              Canal comercial não configurado. Seus dados não serão enviados ou armazenados nesta
              etapa.
            </div>
          </div>
          <form onSubmit={submit}>
            <div className="form-grid">
              <label className="field">
                Nome
                <input
                  name="nome"
                  autoComplete="name"
                  required
                  maxLength={120}
                  placeholder="Seu nome"
                />
              </label>
              <label className="field">
                Empresa ou instituição
                <input
                  name="empresa"
                  autoComplete="organization"
                  required
                  maxLength={180}
                  placeholder="Nome da organização"
                />
              </label>
              <label className="field">
                E-mail
                <input
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  placeholder="voce@organizacao.com"
                />
              </label>
              <label className="field">
                Telefone
                <input
                  name="telefone"
                  type="tel"
                  autoComplete="tel"
                  required
                  pattern="[+0-9() .-]{8,25}"
                  placeholder="(00) 00000-0000"
                  title="Informe um telefone com 8 a 25 caracteres."
                />
              </label>
              <label className="field field-wide">
                Tipo de organização
                <select name="tipo" required defaultValue="">
                  <option value="" disabled>
                    Selecione uma opção
                  </option>
                  {[
                    "Empresa",
                    "Universidade ou instituição de ensino",
                    "Condomínio",
                    "Centro comercial",
                    "Organização",
                    "Cooperativa ou operador de reciclagem",
                    "Outro",
                  ].map((type) => (
                    <option key={type}>{type}</option>
                  ))}
                </select>
              </label>
              <label className="field field-wide">
                Mensagem
                <textarea
                  name="mensagem"
                  rows={4}
                  maxLength={2000}
                  required
                  placeholder="Conte um pouco sobre sua organização e seu interesse."
                />
              </label>
            </div>
            <Button variant="hero" type="submit" className="h-11">
              Verificar solicitação <ArrowRight />
            </Button>
            <p className="body-copy mt-3">
              Envio indisponível até a configuração do canal comercial.
            </p>
            {attempted && (
              <div role="alert" className="notice mt-5">
                <Info />
                Os campos foram validados, mas a solicitação não foi enviada. Aguardando integração
                do canal comercial.
              </div>
            )}
          </form>
        </div>
      </div>
    </SiteShell>
  );
}
