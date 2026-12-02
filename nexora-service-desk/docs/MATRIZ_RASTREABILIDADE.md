# Rastreabilidade — PDF Nexora → sistema implementado

Referência: **Projeto Service Desk Nexora ITIL 4 — versão sem página 2** (anexada a esta pasta).

| Seção do PDF | Tradução no software | Situação no MVP |
|---|---|---|
| 1. Contexto da empresa | Identidade Nexora, cenários fictícios e usuários de demonstração | Representado |
| 2. SVS e stakeholders | Indicadores, serviços e papéis internos | Parcial: stakeholders externos são conceituais |
| 3. Canais e N0–N3 | Portal web, base de conhecimento, atribuição por equipe | Parcial: sem e-mail, telefone e integração com N3 |
| 4. Papéis e RACI | Perfis de solicitante, N1, N2, gerente e segurança com permissões | Implementado para fluxos de acesso |
| 5. Catálogo | REQ-01 a REQ-07 no PostgreSQL | Implementado |
| 6. Formulário e fluxo | Requisição, aprovar/negar, executar, validar | Implementado; sem delegação automática de aprovação |
| 7. Incidentes | Registro, diagnóstico, escalonamento humano e validação | Implementado em nível MVP |
| 8. Matriz e escalonamento | Matriz impacto × urgência P1–P4, atribuição | Implementado; sem alarmes automáticos |
| 9. SLA e KPIs | Prazos e painel FCR, MTTR, CSAT, cumprimento de resposta | Implementado com simplificações documentadas |
| 10. Problemas/RCA/KEDB | Cadastro de problemas e base de conhecimento | Implementado; sem RCA guiada de cinco porquês |
| 11. RFC | Risco, janela, testes, rollback, aprovação e histórico | Implementado; sem integração com executor real |
| 12. Segurança e LGPD | Acesso por perfil, chamados restritos, validação e hash de senha | Parcial: não é implantação integral de LGPD |
| 13. Continuidade e CIR | Oportunidades CIR; arquitetura Docker com persistência | Parcial: sem alta disponibilidade/RTO-RPO demonstrado |
| 14. Conclusão e anexos | Repositório, exercícios, fontes, arquitetura e limitações | Documentado |

## Artefatos obrigatórios do professor

- **Catálogo com pelo menos cinco itens:** sete requisições fictícias em `api/src/seed.js`.
- **Quatro incidentes classificados e workaround:** cinco incidentes iniciais; workaround registrado em problema e conhecimento de Pix, com limites de segurança.
- **SLA P1–P4 e KPIs:** `api/src/rules.js` e endpoint `/api/dashboard`.
- **RFC com riscos, testes, autorização e rollback:** `changes`, `change_events`, endpoints e formulário.
- **Registro de melhoria com três ou mais oportunidades:** quatro registros `CIR-01` a `CIR-04`.

**Convenção:** os registros iniciais são dados ilustrativos de funcionamento, não resultados reais da fintech, que é fictícia.
