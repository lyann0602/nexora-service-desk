# Arquitetura e correspondência com o documento Nexora

```mermaid
flowchart LR
  U[Colaborador / N1 / N2 / Gerência] --> W[React + TypeScript / Nginx]
  W -->|HTTPS em produção / HTTP localhost| A[API Node.js + Express]
  A -->|SQL parametrizado| D[(PostgreSQL)]
  A --> H[Histórico e trilha de eventos]
  A --> S[Prioridades e SLAs]
  A --> G[Autorização / RBAC]
```

- **Seções 1–4:** contexto, SPOC virtual centralizado, papéis N1/N2/gerente/segurança. Login RBAC e navegação adaptada ao papel. O registro inicial não tem contato direto com engenharia.
- **Seções 5–6:** 7 itens do catálogo, formulário com descrição e finalidade, fluxo de requisição e aprovação para itens não pré-aprovados.
- **Seções 7–8:** tickets de incidentes, matriz 3×3 de impacto/urgência, prioridade P1–P4, atribuição e transições auditáveis. Gatilhos humanos de incidente maior e escalonamentos avançados ficam fora do MVP.
- **Seção 9:** metas propostas P1 10min/1h; P2 30min/4h; P3 2h úteis/2 dias úteis; P4 4h úteis/5 dias úteis, métricas de SLA, MTTR, FCR e CSAT.
- **Seção 10:** problemas e registros de erros conhecidos com causa e contorno; os exemplos demonstrativos são hipóteses e não diagnósticos verdadeiros.
- **Seção 11:** RFC com justificativa, risco, testes, rollback, aprovação segregada e acompanhamento de execução.
- **Seção 12:** autenticação, visibilidade restrita, sem anexos no MVP para reduzir exposição. O sistema não implementa todas as obrigações LGPD.
- **Seção 13:** CIR com pelo menos 3 oportunidades, responsável e metas; continuidade e RTO/RPO são documentos propostos, não infraestrutura implementada.
- **Seção 14:** o próprio repositório, fluxos de uso e dados de exemplo servem de artefatos executáveis.

## Esquema

Entidades principais: `users`, `catalog_items`, `tickets`, `ticket_events`, `ticket_comments`, `problems`, `changes`, `improvements`, `knowledge_articles`.

O banco usa chaves UUID para entidades, FKs para responsáveis e solicitantes e códigos legíveis de atendimento. O frontend não contém regra de permissão autoritativa: a API autentica e autoriza cada operação. A criação de RFC e requisições exige aprovação de um papel elegível; RFC não pode ser autoaprovada pelo autor.

## Fluxos de estado

**Incidente:** `novo → em_triagem → em_execucao → aguardando_validacao → concluido`. O solicitante pode recusar validação e retornar a `em_execucao`. Cancelamento é permitido em etapas previstas.

**Requisição:** `aguardando_aprovacao → em_execucao → aguardando_validacao → concluido` ou negativa. Itens pré-aprovados iniciam em `em_execucao`.

**Mudança:** `aguardando_aprovacao → aprovada → em_execucao → implementada/revertida → encerrada`. Negativa encerra a possibilidade de execução.

## Endpoints principais

| Método | Endpoint | Finalidade |
|---|---|---|
| POST | `/api/auth/login` | Login e cookie de sessão |
| GET | `/api/auth/me` | Sessão atual |
| POST | `/api/auth/logout` | Sair |
| GET | `/api/dashboard` | KPIs |
| GET/POST | `/api/tickets` | Listar/criar chamados |
| GET | `/api/tickets/:id` | Detalhe, comentários e eventos |
| PATCH | `/api/tickets/:id/assign` | Atribuir atendente |
| PATCH | `/api/tickets/:id/status` | Mudança de status validada |
| POST | `/api/tickets/:id/approve` | Aprovação de requisição |
| POST | `/api/tickets/:id/confirm` | Aceite/reabertura pelo solicitante |
| GET | `/api/catalog` | Catálogo |
| GET/POST/PATCH | `/api/problems` | Registro de problema (PATCH `/:id`) |
| GET/POST | `/api/changes` | RFC |
| POST | `/api/changes/:id/decision` | Aprovar ou rejeitar RFC |
| PATCH | `/api/changes/:id/status` | Implantação, rollback, encerramento |
| GET/POST/PATCH | `/api/improvements` | CIR |
| GET/POST | `/api/knowledge` | Artigos de conhecimento |

## Regra de SLA

P1 e P2 usam minutos corridos; P3 e P4 usam calendário de 07h–19h, segunda a sexta. A simulação utiliza Brasília UTC-3 (sem feriados/horário de verão). O armazenamento é UTC no PostgreSQL. Prazos de requisições seguem minutos úteis; espera por aprovação ainda não usa relógio próprio.
