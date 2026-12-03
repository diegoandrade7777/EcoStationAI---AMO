import { useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { ArrowRight,  LockKeyhole, Mail, RotateCcw, ShieldCheck, User } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { BrandLogo } from "@/components/ecostation/brand-logo";
import { pageHead } from "@/lib/ecostation";
import { useServerFn } from "@tanstack/react-start";
import { registerCitizenAccount } from "@/lib/totem.functions";

export const Route = createFileRoute("/auth")({
  validateSearch: (s: Record<string, unknown>) => ({
    redirect: typeof s["redirect"] === "string" ? (s["redirect"] as string) : undefined,
  }),
  head: () => pageHead("Entrar", "Acesse o Totem de reciclagem ou a área de gestão da EcoStation AI."),
  component: AuthPage,
});

function AuthPage() {
  const { redirect: back } = Route.useSearch();
  const navigate = useNavigate();
  const [mode, setMode] = useState<"in" | "up" | "forgot">("in");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const registerFn = useServerFn(registerCitizenAccount);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      if (mode === "in") {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        const target = back && back.startsWith("/") && !back.startsWith("//") ? back : "/totem";
        navigate({ to: target });
      } else if (mode === "up") {
      const cleanName = name.trim();
        await registerFn({ data: { name: cleanName, email: email.trim(), password } });
        const { error: signInErr } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (signInErr) throw signInErr;
        toast.success("Conta criada! Bem-vindo ao Totem EcoStation.");
        navigate({ to: "/totem" });
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: `${window.location.origin}/reset-password`,
        });
        if (error) throw error;
        toast.success("Enviamos um link de redefinição para seu e-mail.");
        setMode("in");
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Falha na autenticação");
    } finally {
      setBusy(false);
    }
  }

  async function signInWithGoogle() {
    setBusy(true);
    try {
      const target = back && back.startsWith("/") && !back.startsWith("//") ? back : "/totem";
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${window.location.origin}${target}`,
        },
      });
      if (error) throw error;
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Falha ao entrar com Google");
      setBusy(false);
    }
  }

  return (
    <div className="relative grid min-h-screen place-items-center overflow-hidden bg-background px-4 py-8">
      <div className="pointer-events-none absolute top-0 right-0 size-80 translate-x-1/3 -translate-y-1/3 rounded-full bg-lime/10 blur-3xl" />
      <div className="pointer-events-none absolute bottom-0 left-0 size-80 -translate-x-1/3 translate-y-1/3 rounded-full bg-tech/10 blur-3xl" />
      <form
        onSubmit={submit}
        className="panel page-enter relative w-full max-w-md overflow-hidden p-0"
      >
        <div className="bg-forest px-7 py-6 text-center">
          <BrandLogo className="mx-auto h-36 w-[210px] rounded-2xl bg-forest p-4" />
          <div className="mt-3 flex items-center justify-center gap-1.5 text-[10px] font-bold tracking-[0.16em] text-primary-foreground/60 uppercase">
            <ShieldCheck className="size-3.5 text-lime" /> Coleta Inteligente & EcoPoints
          </div>
        </div>
        <div className="space-y-4 p-6 sm:p-7">
          <div>
            <div className="mb-1 text-[10px] font-extrabold tracking-[0.14em] text-primary uppercase">
              {mode === "up" ? "Cadastro rápido" : "Acesso ao Totem"}
            </div>
            <h1 className="text-2xl font-extrabold tracking-[-0.035em] text-forest">
              {mode === "in"
                ? "Bem-vindo à EcoStation"
                : mode === "up"
                  ? "Criar conta gratuita"
                  : "Recuperar senha"}
            </h1>
            <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
              {mode === "up"
                ? "Crie sua conta para usar o Totem e acumular EcoPoints. Seu ID sequencial é gerado automaticamente pela ordem de criação da conta."
                : "Entre para acessar o Totem de reciclagem (ou painel administrativo, se gestor)."}
            </p>
          </div>
          {mode === "up" && (
            <>
              <div className="space-y-1.5">
                <Label htmlFor="name" className="text-xs font-bold text-forest">
                  Nome
                </Label>
                <div className="relative">
                  <User className="pointer-events-none absolute top-3 left-3 size-4 text-muted-foreground" />
                  <Input
                    id="name"
                    type="text"
                    required
                    className="pl-9"
                    placeholder="Seu nome completo"
                    autoComplete="name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                  />
                </div>
              </div>
            </>
          )}
          <div className="space-y-1.5">
            <Label htmlFor="email" className="text-xs font-bold text-forest">
              E-mail
            </Label>
            <div className="relative">
              <Mail className="pointer-events-none absolute top-3 left-3 size-4 text-muted-foreground" />
              <Input
                id="email"
                type="email"
                required
                className="pl-9"
                placeholder="voce@email.com"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
          </div>
          {mode !== "forgot" && (
            <div className="space-y-1.5">
              <Label htmlFor="pw" className="text-xs font-bold text-forest">
                Senha
              </Label>
              <div className="relative">
                <LockKeyhole className="pointer-events-none absolute top-3 left-3 size-4 text-muted-foreground" />
                <Input
                  id="pw"
                  type="password"
                  required
                  minLength={8}
                  className="pl-9"
                  placeholder="Mínimo de 8 caracteres"
                  autoComplete={mode === "in" ? "current-password" : "new-password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>
            </div>
          )}
          <Button type="submit" className="w-full" disabled={busy}>
            {busy ? (
              <RotateCcw className="animate-spin" />
            ) : mode === "forgot" ? (
              <Mail />
            ) : (
              <ArrowRight />
            )}
            {busy
              ? "Aguarde…"
              : mode === "in"
                ? "Entrar no Totem"
                : mode === "up"
                  ? "Criar conta e começar"
                  : "Enviar link de recuperação"}
          </Button>
          {mode !== "forgot" && (
            <>
              <div className="relative flex items-center py-0.5">
                <div className="grow border-t border-border" />
                <span className="mx-2.5 text-[10px] font-bold text-muted-foreground uppercase">ou</span>
                <div className="grow border-t border-border" />
              </div>
              <Button
                type="button"
                variant="outline"
                className="w-full"
                disabled={busy}
                onClick={() => void signInWithGoogle()}
              >
                <svg className="size-4" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                  />
                </svg>
                {mode === "up" ? "Criar conta com Google" : "Continuar com Google"}
              </Button>
            </>
          )}
          

          <div className="flex justify-between gap-3 border-t pt-4 text-xs font-semibold">
            <button
              type="button"
              className="text-primary transition-colors hover:text-forest hover:underline"
              onClick={() => setMode(mode === "up" ? "in" : "up")}
            >
              {mode === "up" ? "Já tenho conta" : "Criar conta gratuita"}
            </button>
            <button
              type="button"
              className="text-muted-foreground transition-colors hover:text-forest hover:underline"
              onClick={() => setMode("forgot")}
            >
              Esqueci a senha
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
