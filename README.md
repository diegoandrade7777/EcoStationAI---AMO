# ♻️ EcoStation AI — Smart Reciclagem

> Ecossistema inteligente de coleta seletiva, triagem óptica com Visão Computacional, Protocolo Contaminação Zero (Hub Lava & Seca), gamificação via EcoPoints e monitoramento IoT em tempo real.

**Universidade Anhembi Morumbi (UAM) — Campus Mooca**  
**Disciplina:** Projeto e Engenharia de Software (2026)  
**Professora:** Cassia Assis  

---

## 👥 Integrantes do Grupo

| Nome Completo | RA |
| :--- | :--- |
| **Diego Oliveira Andrade** | `12526149232` |
| **Yago Ribeiro Cavden** | `12526147772` |

---

## 🔗 Links Principais do Projeto

* **MVP Funcional Hospedado (NoCode / Web App):** [https://eco-station-showcase.lovable.app](https://eco-station-showcase.lovable.app)
* **Protótipo Interativo de Interface:** Construído e navegável diretamente no ambiente **Lovable** (substituindo o Figma com protótipo funcional conectado ao banco de dados real; capturas disponíveis em [`assets/images/`](./assets/images/)).
* **Vídeo Demonstrativo (YouTube):** [https://youtu.be/GChcbAgffKA](https://youtu.be/GChcbAgffKA)
* **Repositório GitHub:** [https://github.com/diegoandrade7777/EcoStationAI---AMO](https://github.com/diegoandrade7777/EcoStationAI---AMO)

---

## 🎯 Visão Geral da Solução

O **EcoStation AI** combate dois dos maiores gargalos da reciclagem urbana: a contaminação de fardos secos por resíduos orgânicos/gordura e a baixa adesão cidadã à coleta seletiva.

### Como funciona na prática
1. **Totem de Reciclagem (Interface Cidadã):**
   * Identificação rápida por **ID/RA** com teclado numérico touch e acesso rápido (sem coleta de biometria facial, garantindo conformidade com a LGPD e agilidade no totem).
   * **Triagem Óptica com IA Multimodal (Gemini Vision):** Analisa a embalagem em tempo real com filtro anti-pessoa, detecção de sacos fechados/opacos (bloqueio preventivo) e **Protocolo Contaminação Zero** (`dirty_score`), separando automaticamente materiais limpos (*Compartimento Seco*), materiais sujos com óleo/restos (*Hub Lava & Seca*) e orgânicos/rejeitos.
   * **Sensor de Presença & Contingência Offline:** Acionamento automático por detecção de movimento na câmera, feedback sonoro nativo e modo de simulação offline em memória.
   * **Gamificação & Loja de Recompensas:** Conversão imediata de descartes em **EcoPoints** (com cálculo de cashback estimado e emissão de vouchers para transporte público, supermercados e faculdade).
2. **Painel Gestão e ESG:**
   * Indicadores operacionais calculados em tempo real (materiais reciclados por categoria, EcoPoints distribuídos, evolução temporal, ranking de cidadãos e exportação de relatórios em **PDF** e **CSV**).
3. **Área dos Gestores:**
   * Administração completa de estações, mapa georreferenciado, equipamentos, telemetria IoT (alertas de lotação acima de 70%), regras de pontuação/destino, catálogo de recompensas/vouchers, controle de permissões (`admin` e `operador`) e trilha de auditoria.

---

## 📂 Estrutura do Repositório

```text
EcoStationAI---AMO/
├── docs/
│   ├── requirements/
│   │   ├── requisitos-funcionais.md
│   │   ├── requisitos-nao-funcionais.md
│   │   └── priorizacao-moscow.md
│   ├── architecture/
│   │   ├── arquitetura-geral.md
│   │   └── diagrama-componentes.png
│   └── planning/
│       ├── cronograma.md
│       └── product-backlog.md
├── assets/
│   └── images/
│       ├── prototipo-tela-login.png
│       ├── prototipo-tela-totem.png
│       ├── prototipo-tela-gestao-esg.png
│       └── prototipo-tela-gestores.png
├── README.md
└── .gitignore
