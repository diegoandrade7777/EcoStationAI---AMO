import { createFileRoute, Link } from "@tanstack/react-router";
import { LockKeyhole, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SiteShell } from "@/components/ecostation/site-shell";
import { pageHead } from "@/lib/ecostation-content";
export const Route = createFileRoute("/plataforma")({
  head: () =>
    pageHead(
      "Plataforma",
      "Consulte o estado de desenvolvimento do Totem Cidadão, Gestão & ESG e acesso seguro da EcoStation AI.",
    ),
  component: Platform,
});
function Platform() {
  return (
    <SiteShell>
      <div className="container-wide">
        <div className="page-top">
          <div className="eyebrow">Produto em desenvolvimento</div>
          <h1 className="page-title">Plataforma EcoStation AI.</h1>
          <p>
            Totem Cidadão, Gestão & ESG e administração serão disponibilizados em etapas, com acesso
            seguro e dados reais.
          </p>
        </div>
        <div className="empty-state">
          <LockKeyhole />
          <h2>Acesso operacional ainda não configurado.</h2>
          <p>
            A autenticação e o armazenamento de dados pertencem à próxima etapa. Nenhuma conta,
            estação, operação ou saldo de EcoPoints foi criado.
          </p>
          <Button asChild variant="hero">
            <Link to="/demonstracao">
              Explorar demonstração ilustrativa <ArrowRight />
            </Link>
          </Button>
        </div>
      </div>
    </SiteShell>
  );
}
