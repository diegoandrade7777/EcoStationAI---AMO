import {
  BrainCircuit,
  ScanLine,
  CircleUserRound,
  Camera,
  GitBranch,
  Recycle,
  Award,
  Radio,
  Building2,
  GraduationCap,
  Building,
  Store,
  Network,
  Handshake,
  Droplets,
  Cpu,
  ShieldCheck,
  ChartNoAxesCombined,
} from "lucide-react";

export const pillars = [
  {
    icon: BrainCircuit,
    title: "Inteligência artificial",
    text: "Visão computacional para reconhecer materiais e apoiar a classificação dos resíduos.",
    color: "",
    status: "Aguardando integração com o modelo",
  },
  {
    icon: Cpu,
    title: "Automação inteligente",
    text: "Direcionamento do material conforme as condições de aceitação e as regras de descarte.",
    color: "blue",
    status: "Integração operacional planejada",
  },
  {
    icon: Radio,
    title: "Monitoramento IoT",
    text: "Acompanhamento dos compartimentos para uma operação mais conectada e rastreável.",
    color: "neutral",
    status: "Aguardando conexão com sensores",
  },
  {
    icon: Award,
    title: "Engajamento com EcoPoints",
    text: "Um incentivo ao descarte correto, com pontuação vinculada a operações reais e validadas.",
    color: "amber",
    status: "Regras oficiais a configurar",
  },
];
export const steps = [
  {
    icon: CircleUserRound,
    title: "Identificação do usuário",
    text: "Acesso por conta ou identificador, com alternativa sem biometria.",
  },
  {
    icon: Recycle,
    title: "Apresentação do resíduo",
    text: "O material é posicionado diante da câmera da estação.",
  },
  {
    icon: Camera,
    title: "Captura pela câmera",
    text: "Quatro fotografias são capturadas para a análise do material.",
  },
  {
    icon: ScanLine,
    title: "Reconhecimento por IA",
    text: "O modelo identifica a categoria e retorna sua confiança real.",
  },
  {
    icon: GitBranch,
    title: "Análise das condições",
    text: "Regras oficiais definem aceitação, limpeza e eventuais bloqueios.",
  },
  {
    icon: Droplets,
    title: "Direcionamento do material",
    text: "O destino previsto pode ser o compartimento ou o Hub Lava & Seca.",
  },
  {
    icon: Award,
    title: "Registro e pontuação",
    text: "Após a confirmação, a operação e os pontos são registrados com segurança.",
  },
  {
    icon: ChartNoAxesCombined,
    title: "Acompanhamento",
    text: "Registros reais apoiam a gestão, a rastreabilidade e os relatórios.",
  },
];
export const audiences = [
  {
    icon: Building2,
    title: "Empresas",
    text: "Potencial para integrar a reciclagem à rotina corporativa e à gestão de sustentabilidade.",
  },
  {
    icon: GraduationCap,
    title: "Universidades",
    text: "Educação ambiental e participação da comunidade acadêmica em uma experiência conectada.",
  },
  {
    icon: Building,
    title: "Condomínios",
    text: "Uma proposta para tornar a separação de resíduos mais acessível aos moradores.",
  },
  {
    icon: Store,
    title: "Centros comerciais",
    text: "Pontos de descarte orientado em ambientes de grande circulação.",
  },
  {
    icon: Network,
    title: "Organizações",
    text: "Rastreabilidade e engajamento para iniciativas e programas ambientais.",
  },
  {
    icon: Handshake,
    title: "Cooperativas",
    text: "Potencial de conexão com operadores de coleta e cadeias de reciclagem.",
  },
];
export const technologies = [
  "YOLOv8",
  "Python",
  "OpenCV",
  "React",
  "TypeScript",
  "HTML & CSS",
  "Google Colab",
  "Kaggle",
  "Sensores IoT",
];
export const differences = [
  {
    icon: ScanLine,
    title: "Visão computacional",
    text: "Reconhecimento a partir de imagens, com confiança retornada pelo modelo real.",
  },
  {
    icon: Droplets,
    title: "Hub Lava & Seca",
    text: "Conceito de preparação para materiais com limpeza incerta.",
  },
  {
    icon: ShieldCheck,
    title: "Rastreabilidade",
    text: "Operações confirmadas, regras de acesso e separação entre demonstração e dados reais.",
  },
  {
    icon: ChartNoAxesCombined,
    title: "Gestão centralizada",
    text: "Evolução prevista para acompanhar estações, descartes e indicadores documentados.",
  },
];
export const future = [
  "Ampliação das categorias de resíduos",
  "Integração com mais estações",
  "Monitoramento centralizado",
  "Parcerias com cooperativas",
  "Relatórios ambientais documentados",
  "Expansão para novos ambientes",
];
export function pageHead(title: string, description: string) {
  return {
    meta: [
      { title: `${title} | EcoStation AI` },
      { name: "description", content: description },
      { property: "og:title", content: `${title} | EcoStation AI` },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  };
}
