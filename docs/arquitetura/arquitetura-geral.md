# Arquitetura Geral da Solução — EcoStation AI

O **EcoStation AI** adota uma arquitetura modular dividida em quatro camadas operacionais para unir triagem óptica assistida por Inteligência Artificial, regras de prevenção à contaminação, persistência transacional e monitoramento ambiental/operacional.

---

## 1. Diagrama de Arquitetura (Visão de Componentes)

```text
+-----------------------------------------------------------------------------+
|                        CAMADA 1: HARDWARE / EDGE                          |
|  [Webcam / Câmera Óptica]   [Sensor de Presença]   [Sensor Ultrassônico IoT] |
+---------------v------------------------v-----------------------v------------+
                |                        |                       |
                v                        v                       v
+-----------------------------------------------------------------------------+
|                   CAMADA 2: FRONT-END WEB (LOVABLE / REACT)                  |
|  +-----------------------+  +---------------------+  +-------------------+  |
|  | Totem de Reciclagem   |  | Gestão e ESG        |  | Área dos Gestores |  |
|  | - ID/RA & Teclado     |  | - KPIs & Gráficos   |  | - Estações & Mapa |  |
|  | - Visão & Simulação   |  | - Exportação PDF/CSV|  | - Regras & Vouchers|  |
|  +-----------+-----------+  +----------+----------+  +---------+---------+  |
|              |                          |                       |           |
+--------------|--------------------------|-----------------------|-----------+
               |                          |                       |
               v                          v                       v
+-----------------------------------------------------------------------------+
|               CAMADA 3: APLICAÇÃO SERVERLESS & MOTOR DE IA                  |
|  TanStack Start Server Functions:                                           |
|  - classifyWaste (Gemini Vision / Gateway / Serviço Externo)                |
|  - getAiStatus / listAccounts / API Pública de Telemetria                   |
|  - Regras: Filtro Anti-Pessoa | Saco Fechado | Contaminação Zero (0..10)   |
+--------------------------------------+--------------------------------------+
                                       |
                                       v
+-----------------------------------------------------------------------------+
|                  CAMADA 4: BACK-END, DADOS & TELEMETRIA (SUPABASE)           |
|  - PostgreSQL (estações, equipamentos, cidadãos, descartes, recompensas)    |
|  - RPCs Atômicas: confirm_discard | redeem_reward | manage_redemption     |
|  - Auth & RBAC (admin / operador) | Alertas IoT (>= 70% de ocupação)        |
+-----------------------------------------------------------------------------+
