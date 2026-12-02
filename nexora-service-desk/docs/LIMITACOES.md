# Limitações e requisitos antes de uma implantação real

O projeto é uma demonstração funcional baseada em um trabalho acadêmico. **Não é software homologado para operações financeiras nem pronto para produção.**

## Implantado no MVP

- Persistência PostgreSQL, papéis e autorização no servidor, cookies HttpOnly SameSite, senha com hash bcrypt, validação Zod, consultas SQL parametrizadas, trilha de eventos para tickets, fluxo de aprovação e RFC, calculadora de SLA e KPIs.
- Frontend e API integrados por Nginx, ambiente Docker Compose e scripts de geração de segredos.
- Dados iniciais fictícios para demonstrar estados e indicadores. Nada interage com a rede Pix real, contas bancárias, cartões ou dados pessoais reais.

## Evolução necessária para produção

1. **Identidade:** SSO/OIDC, MFA, política individual de senha, recuperação segura, revogação de sessões, RBAC por recurso e ABAC para classificação de dados.
2. **Compliance/LGPD:** avaliação de risco, inventário de dados, base legal, retenção/descarte auditáveis, criptografia em repouso, anonimização, fluxo completo de incidente de segurança e validação Jurídico/DPO.
3. **Segurança web:** TLS obrigatório, cookies `Secure`, proteção CSRF dedicada, CSP validada, headers no proxy, varreduras SAST/DAST/SCA, SBOM, patching e políticas de segredos em cofre.
4. **Auditoria:** trilhas imutáveis/WORM para todas as entidades, correlation ID, retenção, integridade criptográfica, segregação, acesso a relatórios e SIEM.
5. **Processos ITIL:** escalonamento funcional/hierárquico automático, gestão de incidente maior, publicação periódica de atualização, OLA/UC, aprovação por alçadas e substitutos formais, política de pausa e calendário de feriados.
6. **Métricas:** definição formal de chamados elegíveis a FCR, mediana e percentis de MTTR, relógios de SLA de cada tipo, pausas autorizadas, reabertura em até 7 dias, metas por serviço, auditoria dos dados e relatórios executivos.
7. **RFC:** checklist técnico e evidências anexadas com controle de acesso, janelas de mudança, CAB, calendário de mudanças, verificação de janela de execução, PIR e trilha detalhada de aprovações.
8. **Plataforma:** migrações versionadas, testes de integração, testes E2E em navegador, backups restauráveis, redundância, monitoramento, observabilidade, alertas, readiness/liveness, políticas de incidentes, RTO/RPO reais e rotinas de contingência.
9. **Experiência:** notificações, anexos protegidos, paginação para alto volume, filtros por equipe, relatórios exportáveis e central de comunicação de incidentes maiores.
10. **Lançamento:** homologação com Segurança, Arquitetura, Operações, Risco e Jurídico, testes de carga e plano de rollback da própria aplicação.

**Observação:** A interface permite movimentar uma RFC aprovada, mas não altera uma infraestrutura real. O sistema modela e registra a governança, não executa automaticamente mudanças em APIs financeiras.
