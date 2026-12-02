import bcrypt from 'bcryptjs';

export async function seed(pool){
 const {rows:[{count}]}=await pool.query('SELECT COUNT(*)::int AS count FROM users');
 if(count>0)return;
 const password=process.env.DEMO_PASSWORD;
 if(!password || password.length<12 || password.startsWith('ALTERE_')) throw new Error('Defina DEMO_PASSWORD forte no arquivo .env antes de iniciar.');
 const hash=await bcrypt.hash(password,12);
 const people=[
  ['Marina Costa','solicitante@nexora.local','solicitante','Operações de Pagamentos'],
  ['Gabriel Lopes','n1@nexora.local','n1','Service Desk'],
  ['Pedro Martins','n2@nexora.local','n2','SRE e Infraestrutura'],
  ['Mário Braga','gerente@nexora.local','gerente','Gestão de TI'],
  ['Camila Rocha','seguranca@nexora.local','seguranca','Segurança da Informação']
 ];
 const users={};
 for(const [name,email,role,area] of people){const r=await pool.query('INSERT INTO users(name,email,password_hash,role,area) VALUES($1,$2,$3,$4,$5) RETURNING id',[name,email,hash,role,area]);users[role]=r.rows[0].id;}
 const services=[
 ['REQ-01','Redefinir senha corporativa com MFA','Restabelecer acesso de colaborador após validação independente de identidade.','Pré-aprovada','N0 / N1',15,'Titular da conta',false],
 ['REQ-02','Liberar acesso ao CRM','Habilitar perfil corporativo de atendimento B2C.','Gestor do setor','N1 / N2',240,'Colaborador ativo',true],
 ['REQ-03','Acesso somente leitura ao painel Pix','Visualização operacional de filas e taxas do Pix; nunca autoriza transações.','Gestor da área','N2',240,'Analista autorizado',true],
 ['REQ-04','Perfil de consulta antifraude','Consulta controlada às ferramentas antifraude.','Gestor e Segurança','N2',720,'Analista de risco',true],
 ['REQ-05','Notebook e token corporativo','Equipamentos para colaborador elegível.','Gestor solicitante','N1 / Infraestrutura',1440,'RH ou gestor',true],
 ['REQ-06','Provisionamento/desativação de colaborador','Ativação ou desativação de identidade corporativa.','RH e gestor','N2',720,'RH com vínculo válido',true],
 ['REQ-07','Extrato de auditoria do atendimento','Emissão de trilha de auditoria com dados minimizados.','Responsável e controle de acesso','Documentação / N2',1440,'Auditoria ou Compliance',true]
 ];
 for(const c of services) await pool.query('INSERT INTO catalog_items(id,title,description,approver,executor,target_minutes,eligibility,requires_approval) VALUES($1,$2,$3,$4,$5,$6,$7,$8)',c);
 async function ticket(code,kind,title,description,service,priority,impact,urgency,status,requester,assignee,ageMinutes,firstMinutes,resolvedMinutes,csat,fcr,catalog=null){
  const at=new Date(Date.now()-ageMinutes*60000);
  const due=kind==='incidente'?(priority==='P1'?60:priority==='P2'?240:priority==='P3'?1440:3600):240;
  const resp=priority==='P1'?10:priority==='P2'?30:priority==='P3'?120:240;
  const r=await pool.query(`INSERT INTO tickets(code,kind,title,description,service,priority,impact,urgency,status,requester_id,assignee_id,catalog_id,created_at,updated_at,response_due_at,resolution_due_at,first_response_at,resolved_at,csat,fcr)
  VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$13,$14,$15,$16,$17,$18,$19) RETURNING id`,
  [code,kind,title,description,service,priority,impact,urgency,status,requester,assignee,catalog,at,kind==='requisicao'?null:new Date(at.getTime()+resp*60000),status==='aguardando_aprovacao'?null:new Date(at.getTime()+due*60000),firstMinutes==null?null:new Date(at.getTime()+firstMinutes*60000),resolvedMinutes==null?null:new Date(at.getTime()+resolvedMinutes*60000),csat,fcr]);
  await pool.query('INSERT INTO ticket_events(ticket_id,actor_id,action,detail,created_at) VALUES($1,$2,$3,$4,$5)',[r.rows[0].id,requester,'abertura','Registro ilustrativo para navegação inicial.',at]);
  return r.rows[0].id;
 }
 const inc=await ticket('INC-2026-0101','incidente','API Pix retornando erro 502 em pico','Fila de processamento apresenta atraso. Não efetuar reenvio manual de pagamentos pendentes.','Pix','P1','alto','alta','em_execucao',users.solicitante,users.n2,22,3,null,null,false);
 await ticket('INC-2026-0102','incidente','Autenticação de operadores intermitente','Parte dos colaboradores não consegue acessar o painel.','Autenticação','P2','medio','alta','em_triagem',users.solicitante,users.n1,38,16,null,null,false);
 await ticket('INC-2026-0099','incidente','Painel operacional desatualizado','Relatório homologado utilizado como contorno.','Painel Pix','P3','alto','baixa','concluido',users.solicitante,users.n1,3000,25,150,4,true);
 await ticket('INC-2026-0098','incidente','Impressora administrativa sem funcionar','Equipamento reserva utilizado.','Estações de trabalho','P4','baixo','baixa','concluido',users.solicitante,users.n1,8400,80,320,5,true);
 await ticket('INC-2026-0097','incidente','Erro de permissão no CRM','Perfil revisado e sessão renovada.','CRM','P3','medio','media','concluido',users.solicitante,users.n2,3800,14,80,5,false);
 await ticket('REQ-2026-0107','requisicao','Acesso de leitura ao acompanhamento Pix','Solicito acesso somente leitura por 90 dias para orientação de atendimento.','Painel Pix',null,null,null,'aguardando_aprovacao',users.solicitante,null,200,null,null,null,false,'REQ-03');
 await ticket('REQ-2026-0108','requisicao','Redefinição de senha corporativa','Solicitação de redefinição mediante validação de identidade.','Identidade',null,null,null,'concluido',users.solicitante,users.n1,2800,5,12,5,true,'REQ-01');
 await pool.query('INSERT INTO problems(code,title,service,symptom,root_cause,workaround,status,owner_id,ticket_id) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9)',[
  'PRB-2026-006','Falhas HTTP 502 em picos de processamento Pix','Pix','Fila de mensagens acima do tempo limite','Hipótese: escalonamento considera CPU, mas não idade da fila','Failover somente com validação de integridade, idempotência e autorização técnica','erro_conhecido',users.n2,inc]);
 await pool.query(`INSERT INTO changes(code,title,change_type,service,justification,risk,test_plan,rollback_plan,status,author_id,window_start,window_end) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`,[
  'RFC-2026-017','Ajustar escalonamento dos consumidores da fila Pix','normal','Pix','Reduzir ocorrência de 502 em picos sem alterar ledger.',
  'Custo, fila, atraso de conciliação e anomalia de idempotência.','Carga sintética, idade da fila, taxa de erro, idempotência e conciliação sem divergências.',
  'Restaurar configuração anterior versionada, reduzir tráfego e verificar reconciliação em até 15 minutos.','aguardando_aprovacao',users.n2,'2026-11-01T05:00:00Z','2026-11-01T05:30:00Z']);
 const cir=[
 ['CIR-01','FCR abaixo da meta','Publicar 10 artigos de erros conhecidos e treinar N1.','FCR','≥75%',users.gerente],
 ['CIR-02','CSAT abaixo da meta','Padronizar comunicação proativa em P1/P2.','CSAT','≥90%',users.n1],
 ['CIR-03','SLA de primeira resposta','Alertas da fila e ajuste de plantão.','SLA 1ª resposta','≥95%',users.gerente],
 ['CIR-04','Governança de mudanças','Auditar RFC de alto risco com teste e rollback.','Mudanças auditadas','100%',users.seguranca]
 ];
 for(const c of cir)await pool.query('INSERT INTO improvements(code,title,action,metric,goal,owner_id) VALUES($1,$2,$3,$4,$5,$6)',c);
 await pool.query(`INSERT INTO knowledge_articles(title,service,symptoms,solution,safety_notes,created_by) VALUES($1,$2,$3,$4,$5,$6)`,[
  'KE-2026-003 | HTTP 502 no fluxo Pix','Pix','HTTP 502 em picos, fila crescente e latência de autorização.',
  'Verificar telemetria e escalar imediatamente ao N2/SRE. Failover exige autorização e validações de integridade.',
  'Não reenviar Pix pendente, nem modificar registros financeiros manualmente.',users.n2]);
 console.log('Dados de demonstração criados: 5 usuários, 7 itens de catálogo, chamados, problema, RFC e CIR.');
}
