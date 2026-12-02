# Requisitos Funcionais — EcoStation AI

Este documento apresenta os requisitos funcionais do **EcoStation AI**, destacando os recursos ligados à classificação óptica por IA e às regras operacionais do sistema.

## 1. Totem de Reciclagem (Operação do Cidadão)

| ID | Requisito | Descrição | Destaque IA / Automação |
| :--- | :--- | :--- | :--- |
| **RF01** | Identificação por ID/RA | Permitir identificação do cidadão via digitação, teclado numérico touch ou botões de acesso rápido, criando o cadastro quando necessário. | Substitui a biometria facial inicial no protótipo do totem, agilizando o uso e evitando coleta biométrica. |
| **RF02** | Captura Óptica e Sensor de Presença | Capturar imagem do resíduo pela câmera ou envio de foto, com disparo automático por detecção de movimento. | **IA / Visão:** Detecção automática de presença diante da lente. |
| **RF03** | Classificação de Resíduos por IA | Classificar o item visualizado em `plastico`, `metal`, `vidro`, `papel`, `organico` ou `outros` com nível de confiança. | **IA:** Reconhecimento visual em tempo real com saída estruturada. |
| **RF04** | Protocolo Contaminação Zero (Hub Lava & Seca) | Avaliar limpeza (`isClean` e `dirty_score` de 0 a 10) e direcionar recicláveis com sujeira/óleo/líquidos escuros para `reciclavel_sujo` (Hub Lava & Seca). | **IA:** Impede que materiais contaminados estraguem o lote seco prensado. |
| **RF05** | Filtro Anti-Pessoa e Bloqueio de Saco Fechado | Rejeitar leituras sem resíduo (`objectDetected = false`) e sinalizar sacos fechados/opacos (`isClosedBag = true`) para abertura prévia. | **IA:** Previne fraudes e bloqueios operacionais no compartimento. |
| **RF06** | Registro de Descarte e EcoPoints | Exibir material, confiança, destino e pontuação, gravando o descarte e atualizando os pontos do cidadão ao confirmar. | Integração direta com o saldo do usuário. |
| **RF07** | Simulação Offline e Demonstração Guiada | Oferecer cenários simulados em memória e passo a passo guiado para testes e contingência sem internet. | Garante continuidade em apresentações ou falhas de rede. |
| **RF08** | Resgate de Recompensas e Vouchers | Consultar saldo de EcoPoints, cashback estimado e recompensas ativas, gerando voucher de resgate. | Incentiva a recorrência no descarte seletivo. |

## 2. Gestão e ESG

| ID | Requisito | Descrição |
| :--- | :--- | :--- |
| **RF09** | Indicadores Operacionais e Ambientais | Exibir totais de itens reciclados, quantidades por categoria, EcoPoints distribuídos, participantes e estações. |
| **RF10** | Filtros de Período e Estação | Filtrar os dados por intervalo de datas/período e por estação selecionada. |
| **RF11** | Gráficos, Comparativo e Ranking | Exibir gráficos, comparação com o período anterior e ranking de cidadãos. |
| **RF12** | Exportação de Relatórios | Exportar os dados filtrados em **PDF** e **CSV**. |

## 3. Área dos Gestores

| ID | Requisito | Descrição |
| :--- | :--- | :--- |
| **RF13** | Gestão de Estações e Mapa | Cadastrar, editar e acompanhar estações e suas localizações no mapa. |
| **RF14** | Telemetria IoT e Alertas (70%) | Acompanhar níveis de ocupação e alertas quando o limite configurado (padrão 70%) é atingido. |
| **RF15** | Regras de Materiais | Configurar destino, pontuação e valor de referência por categoria/material. |
| **RF16** | Recompensas e Cupons | Configurar recompensas do Totem e validar ou cancelar/estornar cupons. |
| **RF17** | Permissões e Histórico | Gerenciar papéis (`admin` e `operador`) e consultar o log de atividades. |
