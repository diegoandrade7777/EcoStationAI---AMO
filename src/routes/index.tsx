import { createFileRoute, redirect } from "@tanstack/react-router";
import { pageHead } from "@/lib/ecostation";

export const Route = createFileRoute("/")({
  head: () =>
    pageHead(
      "Operação",
      "Aplicação operacional da EcoStation AI: Totem, Gestão e ESG e Área dos Gestores.",
    ),
  beforeLoad: () => {
    throw redirect({ to: "/totem" });
  },
});
