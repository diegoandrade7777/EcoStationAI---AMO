# Requisitos Não-Funcionais — EcoStation AI

| ID | Categoria | Requisito | Como é Atendido no Projeto |
| :--- | :--- | :--- | :--- |
| **RNF01** | **Desempenho** | Resposta ágil na triagem óptica | Imagens comprimidas/redimensionadas no cliente, limite de tempo nas requisições e configuração para evitar latência excessiva. |
| **RNF02** | **Disponibilidade** | Resiliência a falhas externas | Alternância entre modelos de IA, leitura tolerante de JSON e modo de **Simulação offline** no totem. |
| **RNF03** | **Segurança e Privacidade** | Proteção de chaves e dados do cidadão | Chaves de API mantidas no lado do servidor e identificação por RA/ID sem armazenamento de biometria facial, com máscara visual de RA. |
| **RNF04** | **Controle de Acesso** | Autenticação e perfis de uso | Acesso autenticado com separação de permissões entre administrador e operador. |
| **RNF05** | **Consistência de Dados** | Integridade de saldo, descartes e cupons | Operações críticas executadas por rotinas transacionais no banco de dados. |
| **RNF06** | **Usabilidade** | Operação simples em tela touch | Teclado numérico na tela, feedback visual claro, feedback sonoro com opção de mudo e atalhos rápidos. |
| **RNF07** | **Manutenibilidade** | Código organizado e tipado | Estrutura modular em TypeScript com validação de dados e rotas organizadas. |
