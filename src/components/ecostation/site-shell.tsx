import { useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { Recycle, ArrowUpRight, Menu, X, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";

const links = [
  { to: "/solucao", label: "A solução" },
  { to: "/como-funciona", label: "Como funciona" },
  { to: "/demonstracao", label: "Demonstração" },
  { to: "/tecnologia", label: "Tecnologia" },
] as const;
export function Brand() {
  return (
    <Link to="/" className="brand" aria-label="EcoStation AI — início">
      <span className="brand-mark">
        <Recycle />
      </span>
      <span>
        EcoStation <span className="brand-ai">AI</span>
      </span>
    </Link>
  );
}
export function SiteShell({ children }: { children: ReactNode }) {
  const [menu, setMenu] = useState(false);
  return (
    <>
      <header className="site-header">
        <div className="container-wide header-inner">
          <Brand />
          <nav className="desktop-nav" aria-label="Navegação principal">
            {links.map((link) => (
              <Link key={link.to} to={link.to} className="nav-link">
                {link.label}
              </Link>
            ))}
          </nav>
          <div className="header-actions">
            <Button asChild variant="ghost" className="portal-button text-xs">
              <Link to="/plataforma">
                Acessar plataforma <ArrowUpRight />
              </Link>
            </Button>
            <Button asChild variant="hero" className="presentation-button text-xs h-10">
              <Link to="/apresentacao">
                Solicitar apresentação <ArrowUpRight />
              </Link>
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="mobile-menu-button"
              aria-label={menu ? "Fechar menu" : "Abrir menu"}
              aria-expanded={menu}
              onClick={() => setMenu(!menu)}
            >
              {menu ? <X /> : <Menu />}
            </Button>
          </div>
        </div>
        {menu && (
          <nav className="mobile-nav" aria-label="Navegação móvel">
            {links.map((link) => (
              <Link key={link.to} to={link.to} onClick={() => setMenu(false)}>
                {link.label}
              </Link>
            ))}
            <Link to="/plataforma" onClick={() => setMenu(false)}>
              Acessar plataforma
            </Link>
            <Link to="/apresentacao" onClick={() => setMenu(false)}>
              Solicitar apresentação
            </Link>
          </nav>
        )}
      </header>
      <main>{children}</main>
      <footer className="site-footer">
        <div className="container-wide">
          <div className="footer-main">
            <div>
              <Brand />
              <p>
                Inteligência artificial, automação e sustentabilidade.
                <br />
                Smart Reciclagem em Etapas.
              </p>
            </div>
            <nav className="footer-links" aria-label="Navegação do rodapé">
              <Link to="/solucao">A solução</Link>
              <Link to="/demonstracao">Demonstração</Link>
              <Link to="/tecnologia">Tecnologia</Link>
              <Link to="/apresentacao">Contato</Link>
            </nav>
          </div>
          <div className="footer-bottom">
            <span>© EcoStation AI. Tecnologia aplicada à sustentabilidade.</span>
            <span>Projeto em desenvolvimento · Evolução em etapas</span>
          </div>
        </div>
      </footer>
    </>
  );
}
export function ConversionBand() {
  return (
    <section className="cta-band">
      <div className="container-wide cta-inner">
        <div>
          <h2>Vamos transformar a maneira como sua organização recicla?</h2>
          <p>
            Conheça a EcoStation AI e descubra o potencial de uma gestão de resíduos mais
            inteligente.
          </p>
        </div>
        <Button asChild variant="hero" size="lg" className="h-12 shrink-0 text-xs">
          <Link to="/apresentacao">
            Solicitar apresentação <ArrowRight />
          </Link>
        </Button>
      </div>
    </section>
  );
}
