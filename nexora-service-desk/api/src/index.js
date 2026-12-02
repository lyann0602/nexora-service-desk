import express from 'express';
import pg from 'pg';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import {z, ZodError} from 'zod';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {randomBytes} from 'node:crypto';
import {deadlines, priorityFor, roleCanManage, roleCanApprove, canReadTicket} from './rules.js';
import {seed} from './seed.js';

const secret=process.env.JWT_SECRET;
if(!secret || secret.length<32 || secret.startsWith('ALTERE_')) throw new Error('Configure JWT_SECRET com 32 caracteres ou mais em .env');
if(!process.env.DATABASE_URL) throw new Error('DATABASE_URL não configurada');
const pool=new pg.Pool({connectionString:process.env.DATABASE_URL,max:12,connectionTimeoutMillis:10000});
const app=express();
app.disable('x-powered-by');
// Apenas um proxy reverso Nginx de confiança precede a API no Docker.
app.set('trust proxy', 1);
app.use(helmet());app.use(express.json({limit:'128kb'}));app.use(cookieParser());
const wrap=fn=>(req,res,next)=>Promise.resolve(fn(req,res,next)).catch(next);
const error=(status,message)=>Object.assign(new Error(message),{status});
const str=(max=2000,min=1)=>z.string().trim().min(min).max(max);
const id=z.string().uuid();
const role=z.enum(['solicitante','n1','n2','gerente','seguranca']);
const isStaff=(req,res,next)=>roleCanManage(req.user.role)?next():next(error(403,'Ação reservada à equipe de suporte.'));
const isManager=(req,res,next)=>roleCanApprove(req.user.role)?next():next(error(403,'Aprovação exige Gerência ou Segurança.'));
function safeUser(u){return {id:u.id,name:u.name,email:u.email,role:u.role,area:u.area};}
function audit(ticketId,actorId,action,detail){return pool.query('INSERT INTO ticket_events(ticket_id,actor_id,action,detail) VALUES($1,$2,$3,$4)',[ticketId,actorId,action,detail]);}
function changeAudit(changeId,actorId,action,detail){return pool.query('INSERT INTO change_events(change_id,actor_id,action,detail) VALUES($1,$2,$3,$4)',[changeId,actorId,action,detail]);}
function makeCode(prefix){return `${prefix}-${new Date().getFullYear()}-${randomBytes(3).toString('hex').toUpperCase()}`}
async function auth(req,res,next){
 try{
  const token=req.cookies.nexora_session;
  if(!token)throw error(401,'Faça login para continuar.');
  const payload=jwt.verify(token,secret,{algorithms:['HS256']});
  const {rows:[user]}=await pool.query('SELECT id,name,email,role,area,active FROM users WHERE id=$1',[payload.sub]);
  if(!user?.active)throw error(401,'Sessão inválida.');
  req.user=user;next();
 }catch(e){next(e.status?e:error(401,'Sessão inválida ou expirada.'))}
}
const loginLimiter=rateLimit({windowMs:15*60*1000,limit:12,standardHeaders:'draft-7',legacyHeaders:false,message:{error:'Muitas tentativas. Tente novamente mais tarde.'}});
app.get('/api/health',wrap(async(_req,res)=>{await pool.query('SELECT 1');res.json({status:'ok',service:'nexora-api'})}));
app.post('/api/auth/login',loginLimiter,wrap(async(req,res)=>{
 const data=z.object({email:z.string().email(),password:z.string().min(1)}).parse(req.body);
 const {rows:[user]}=await pool.query('SELECT * FROM users WHERE email=LOWER($1) AND active=true',[data.email]);
 if(!user || !(await bcrypt.compare(data.password,user.password_hash)))throw error(401,'Credenciais inválidas.');
 const token=jwt.sign({},secret,{subject:user.id,expiresIn:'8h',algorithm:'HS256'});
 res.cookie('nexora_session',token,{httpOnly:true,sameSite:'strict',secure:process.env.COOKIE_SECURE==='true',maxAge:8*3600*1000,path:'/'});
 res.json({user:safeUser(user)});
}));
app.post('/api/auth/logout',(_req,res)=>{res.clearCookie('nexora_session',{path:'/'});res.json({ok:true})});
app.get('/api/auth/me',auth,(req,res)=>res.json({user:safeUser(req.user)}));
app.get('/api/catalog',auth,wrap(async(_req,res)=>{const {rows}=await pool.query('SELECT * FROM catalog_items WHERE active=true ORDER BY id');res.json(rows)}));
app.get('/api/users',auth,isStaff,wrap(async(_req,res)=>{const {rows}=await pool.query('SELECT id,name,role,area FROM users WHERE active=true ORDER BY name');res.json(rows)}));

app.get('/api/dashboard',auth,wrap(async(req,res)=>{
 const scope=roleCanManage(req.user.role)?'':`WHERE requester_id=$1`;
 const params=scope?[req.user.id]:[];
 const {rows:tickets}=await pool.query(`SELECT kind,status,priority,created_at,first_response_at,response_due_at,resolved_at,csat,fcr,restricted,requester_id FROM tickets ${scope}`,params);
 const visible=tickets.filter(t=>!t.restricted || ['gerente','seguranca'].includes(req.user.role) || t.requester_id===req.user.id);
 const incidents=visible.filter(t=>t.kind==='incidente');const closed=incidents.filter(t=>t.resolved_at);
 const csat=visible.filter(t=>t.csat!=null);const responses=incidents.filter(t=>t.response_due_at && (t.first_response_at || new Date(t.response_due_at)<new Date()));
 const minutes=closed.reduce((sum,t)=>sum+(new Date(t.resolved_at)-new Date(t.created_at))/60000,0);
 const byPriority=['P1','P2','P3','P4'].map(priority=>({label:priority,count:incidents.filter(t=>t.priority===priority).length}));
 const open=visible.filter(t=>!['concluido','negado','cancelado'].includes(t.status));
 res.json({total:visible.length,open:open.length,incidents:incidents.length,requests:visible.filter(t=>t.kind==='requisicao').length,
  overdue:open.filter(t=>t.resolution_due_at && new Date(t.resolution_due_at)<new Date()).length,
  fcr:closed.length?Math.round(closed.filter(t=>t.fcr).length/closed.length*1000)/10:null,
  mttr:closed.length?Math.round(minutes/closed.length):null,
  csat:csat.length?Math.round(csat.filter(t=>t.csat>=4).length/csat.length*1000)/10:null,
  slaResponse:responses.length?Math.round(responses.filter(t=>new Date(t.first_response_at)<=new Date(t.response_due_at)).length/responses.length*1000)/10:null,
  byPriority,byStatus:[...new Set(visible.map(t=>t.status))].map(status=>({label:status,count:visible.filter(t=>t.status===status).length}))});
}));

app.get('/api/tickets',auth,wrap(async(req,res)=>{
 const query=z.object({search:z.string().max(100).optional(),kind:z.enum(['incidente','requisicao']).optional(),status:z.string().max(50).optional(),mine:z.enum(['true','false']).optional()}).parse(req.query);
 const clauses=[];const values=[];
 if(!roleCanManage(req.user.role)||query.mine==='true'){values.push(req.user.id);clauses.push(`t.requester_id=$${values.length}`)}
 if(!['gerente','seguranca'].includes(req.user.role)){values.push(req.user.id);clauses.push(`(NOT t.restricted OR t.requester_id=$${values.length})`)}
 if(query.kind){values.push(query.kind);clauses.push(`t.kind=$${values.length}`)}
 if(query.status){values.push(query.status);clauses.push(`t.status=$${values.length}`)}
 if(query.search){values.push(`%${query.search}%`);clauses.push(`(t.code ILIKE $${values.length} OR t.title ILIKE $${values.length} OR t.service ILIKE $${values.length})`)}
 const {rows}=await pool.query(`SELECT t.*,u.name AS requester_name,a.name AS assignee_name FROM tickets t JOIN users u ON u.id=t.requester_id LEFT JOIN users a ON a.id=t.assignee_id ${clauses.length?'WHERE '+clauses.join(' AND '):''} ORDER BY t.created_at DESC LIMIT 200`,values);
 res.json(rows);
}));
app.post('/api/tickets',auth,wrap(async(req,res)=>{
 const data=z.object({kind:z.enum(['incidente','requisicao']),title:str(180),description:str(3000,10),service:str(100),
  impact:z.enum(['alto','medio','baixo']).optional(),urgency:z.enum(['alta','media','baixa']).optional(),catalog_id:z.string().max(12).optional(),restricted:z.boolean().default(false)}).parse(req.body);
 let catalog=null,priority=null,status='novo';
 if(data.kind==='incidente'){
  if(!data.impact||!data.urgency)throw error(400,'Informe impacto e urgência.');
  priority=priorityFor(data.impact,data.urgency);
 }else{
  if(!data.catalog_id)throw error(400,'Selecione um serviço do catálogo.');
  const {rows}=await pool.query('SELECT * FROM catalog_items WHERE id=$1 AND active=true',[data.catalog_id]);catalog=rows[0];
  if(!catalog)throw error(400,'Serviço do catálogo não encontrado.');
  status=catalog.requires_approval?'aguardando_aprovacao':'em_execucao';
 }
 const now=new Date();const due=deadlines(data.kind,priority,catalog?.target_minutes,now);
 // Requisições com aprovação iniciam o prazo de execução só após autorização.
 if(data.kind==='requisicao' && catalog?.requires_approval)due.resolution_due_at=null;
 const code=makeCode(data.kind==='incidente'?'INC':'REQ');
 const {rows:[ticket]}=await pool.query(`INSERT INTO tickets(code,kind,title,description,service,catalog_id,requester_id,impact,urgency,priority,restricted,status,response_due_at,resolution_due_at)
 VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14) RETURNING *`,[code,data.kind,data.title,data.description,data.service,catalog?.id||null,req.user.id,data.kind==='incidente'?data.impact:null,data.kind==='incidente'?data.urgency:null,priority,data.restricted,status,due.response_due_at,due.resolution_due_at]);
 await audit(ticket.id,req.user.id,'abertura',`Ticket registrado como ${data.kind}${priority?' / '+priority:''}.`);
 res.status(201).json(ticket);
}));
async function loadTicket(req){id.parse(req.params.id);const {rows:[ticket]}=await pool.query('SELECT t.*,r.name AS requester_name,a.name AS assignee_name FROM tickets t JOIN users r ON r.id=t.requester_id LEFT JOIN users a ON a.id=t.assignee_id WHERE t.id=$1',[req.params.id]);if(!ticket)throw error(404,'Chamado não encontrado.');if(!canReadTicket(ticket,req.user))throw error(403,'Chamado não acessível.');return ticket}
app.get('/api/tickets/:id',auth,wrap(async(req,res)=>{
 const t=await loadTicket(req);
 const [{rows:events},{rows:comments}]=await Promise.all([
  pool.query('SELECT e.*,u.name AS actor_name FROM ticket_events e LEFT JOIN users u ON e.actor_id=u.id WHERE e.ticket_id=$1 ORDER BY e.created_at DESC',[t.id]),
  pool.query('SELECT c.*,u.name AS author_name FROM ticket_comments c JOIN users u ON c.author_id=u.id WHERE c.ticket_id=$1 ORDER BY c.created_at ASC',[t.id])]);
 res.json({...t,events,comments});
}));
app.post('/api/tickets/:id/comments',auth,wrap(async(req,res)=>{
 const ticket=await loadTicket(req);const {body}=z.object({body:str(2500)}).parse(req.body);
 const {rows:[comment]}=await pool.query('INSERT INTO ticket_comments(ticket_id,author_id,body) VALUES($1,$2,$3) RETURNING *',[ticket.id,req.user.id,body]);
 if(roleCanManage(req.user.role))await pool.query('UPDATE tickets SET first_response_at=COALESCE(first_response_at,NOW()) WHERE id=$1',[ticket.id]);
 await audit(ticket.id,req.user.id,'comentario','Comentário registrado.');res.status(201).json(comment);
}));
app.patch('/api/tickets/:id/assign',auth,isStaff,wrap(async(req,res)=>{
 const t=await loadTicket(req);
 const {assignee_id}=z.object({assignee_id:id}).parse(req.body);
 const {rows:[user]}=await pool.query('SELECT id,name,role FROM users WHERE id=$1 AND active=true',[assignee_id]);
 if(!user||!roleCanManage(user.role))throw error(400,'Atribua a um atendente ativo.');
 const {rows:[updated]}=await pool.query(`UPDATE tickets SET assignee_id=$1,updated_at=NOW() WHERE id=$2 RETURNING *`,[assignee_id,t.id]);
 await audit(t.id,req.user.id,'atribuicao',`Encaminhado para ${user.name} (${user.role}).`);res.json(updated);
}));
app.post('/api/tickets/:id/approve',auth,isManager,wrap(async(req,res)=>{
 const t=await loadTicket(req);
 if(t.kind!=='requisicao'||t.status!=='aguardando_aprovacao')throw error(409,'Solicitação não está aguardando aprovação.');
 if(t.requester_id===req.user.id)throw error(403,'Solicitante não pode aprovar a própria requisição.');
 const {approved,reason}=z.object({approved:z.boolean(),reason:str(500)}).parse(req.body);
 const state=approved?'em_execucao':'negado';
 let due=null;
 if(approved){const {rows:[cat]}=await pool.query('SELECT target_minutes FROM catalog_items WHERE id=$1',[t.catalog_id]);
  if(!cat)throw error(409,'Catálogo não localizado para a requisição.');
  due=deadlines('requisicao',null,cat.target_minutes,new Date()).resolution_due_at;}
 const {rows:[updated]}=await pool.query('UPDATE tickets SET status=$1,approved_by=$2,approved_at=NOW(),resolution_due_at=$3,updated_at=NOW() WHERE id=$4 RETURNING *',[state,req.user.id,due,t.id]);
 await audit(t.id,req.user.id,approved?'aprovacao':'negativa',reason);res.json(updated);
}));
app.patch('/api/tickets/:id/status',auth,isStaff,wrap(async(req,res)=>{
 const t=await loadTicket(req);
 const {status,detail,fcr}=z.object({status:z.enum(['em_triagem','em_execucao','aguardando_validacao','concluido','cancelado']),detail:str(1200),fcr:z.boolean().optional()}).parse(req.body);
 const allowed={novo:['em_triagem','em_execucao','cancelado'],em_triagem:['em_execucao','aguardando_validacao','cancelado'],aguardando_aprovacao:[],em_execucao:['aguardando_validacao','cancelado'],aguardando_validacao:['concluido','em_execucao'],concluido:[],negado:[],cancelado:[]};
 if(!allowed[t.status]?.includes(status))throw error(409,`Transição não permitida: ${t.status} → ${status}.`);
 if(status==='concluido' && t.kind==='requisicao' && !t.approved_at){
  const {rows:[c]}=await pool.query('SELECT requires_approval FROM catalog_items WHERE id=$1',[t.catalog_id]);
  if(c?.requires_approval)throw error(409,'Requisição exige aprovação prévia.');
 }
 const resolved=['aguardando_validacao','concluido'].includes(status);
 const {rows:[updated]}=await pool.query(`UPDATE tickets SET status=$1,updated_at=NOW(),first_response_at=COALESCE(first_response_at,NOW()),resolved_at=CASE WHEN $2 THEN COALESCE(resolved_at,NOW()) ELSE NULL END,fcr=COALESCE($3,fcr) WHERE id=$4 RETURNING *`,[status,resolved,fcr??null,t.id]);
 await audit(t.id,req.user.id,'alteracao_estado',`${t.status} → ${status}. ${detail}`);res.json(updated);
}));
app.post('/api/tickets/:id/confirm',auth,wrap(async(req,res)=>{
 const t=await loadTicket(req);if(t.requester_id!==req.user.id)throw error(403,'Somente o solicitante confirma o atendimento.');
 if(t.status!=='aguardando_validacao')throw error(409,'Ticket não está aguardando validação.');
 const {accepted,csat,comment}=z.object({accepted:z.boolean(),csat:z.number().int().min(1).max(5).optional(),comment:z.string().trim().max(500).default('')}).parse(req.body);
 const next=accepted?'concluido':'em_execucao';
 const {rows:[updated]}=await pool.query(`UPDATE tickets SET status=$1,csat=CASE WHEN $2 THEN $3 ELSE csat END,updated_at=NOW(),resolved_at=CASE WHEN $2 THEN COALESCE(resolved_at,NOW()) ELSE NULL END WHERE id=$4 RETURNING *`,[next,accepted,csat||null,t.id]);
 await audit(t.id,req.user.id,accepted?'validacao':'reabertura',comment|| (accepted?'Usuário confirmou resolução.':'Usuário recusou resolução.'));res.json(updated);
}));

app.get('/api/problems',auth,isStaff,wrap(async(_req,res)=>{const {rows}=await pool.query('SELECT p.*,u.name AS owner_name FROM problems p JOIN users u ON u.id=p.owner_id ORDER BY p.created_at DESC');res.json(rows)}));
app.post('/api/problems',auth,isStaff,wrap(async(req,res)=>{
 const d=z.object({title:str(180),service:str(100),symptom:str(2000),root_cause:str(3000).default('Em investigação'),workaround:str(2000).default('Não definido'),ticket_id:id.optional()}).parse(req.body);
 const {rows:[r]}=await pool.query(`INSERT INTO problems(code,title,service,symptom,root_cause,workaround,ticket_id,owner_id) VALUES($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,[makeCode('PRB'),d.title,d.service,d.symptom,d.root_cause,d.workaround,d.ticket_id||null,req.user.id]);res.status(201).json(r);
}));
app.patch('/api/problems/:id',auth,isStaff,wrap(async(req,res)=>{
 id.parse(req.params.id);const d=z.object({status:z.enum(['aberto','investigando','erro_conhecido','resolvido']),root_cause:str(3000),workaround:str(2000)}).parse(req.body);
 const {rows:[r]}=await pool.query('UPDATE problems SET status=$1,root_cause=$2,workaround=$3 WHERE id=$4 RETURNING *',[d.status,d.root_cause,d.workaround,req.params.id]);if(!r)throw error(404,'Problema não encontrado.');res.json(r);
}));
app.get('/api/changes',auth,isStaff,wrap(async(_req,res)=>{const {rows}=await pool.query(`SELECT c.*,u.name AS author_name,a.name AS approver_name,
 COALESCE((SELECT json_agg(json_build_object('action',e.action,'detail',e.detail,'created_at',e.created_at,'actor_name',au.name) ORDER BY e.created_at DESC) FROM change_events e LEFT JOIN users au ON au.id=e.actor_id WHERE e.change_id=c.id),'[]'::json) AS events
 FROM changes c JOIN users u ON u.id=c.author_id LEFT JOIN users a ON a.id=c.approved_by ORDER BY c.created_at DESC`);res.json(rows)}));
app.post('/api/changes',auth,isStaff,wrap(async(req,res)=>{
 const d=z.object({title:str(180),change_type:z.enum(['padrao','normal','emergencial']),service:str(100),justification:str(3000,10),risk:str(3000,10),test_plan:str(3000,10),rollback_plan:str(3000,10),window_start:z.string().datetime().optional(),window_end:z.string().datetime().optional()}).parse(req.body);
 if(d.change_type==='normal' && (!d.window_start||!d.window_end))throw error(400,'Mudanças normais exigem início e fim da janela planejada.');
 if(d.window_start && d.window_end && new Date(d.window_end)<=new Date(d.window_start))throw error(400,'Fim da janela deve ser posterior ao início.');
 // Até mudanças padrão são registradas; a pré-autorização institucional não foi automatizada no MVP.
 const {rows:[r]}=await pool.query(`INSERT INTO changes(code,title,change_type,service,justification,risk,test_plan,rollback_plan,window_start,window_end,author_id) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING *`,[makeCode('RFC'),d.title,d.change_type,d.service,d.justification,d.risk,d.test_plan,d.rollback_plan,d.window_start||null,d.window_end||null,req.user.id]);await changeAudit(r.id,req.user.id,'abertura','RFC registrada para avaliação da autoridade de mudança.');res.status(201).json(r);
}));
app.post('/api/changes/:id/decision',auth,isManager,wrap(async(req,res)=>{
 id.parse(req.params.id);const d=z.object({approved:z.boolean(),reason:str(1000)}).parse(req.body);
 const {rows:[c]}=await pool.query('SELECT * FROM changes WHERE id=$1',[req.params.id]);if(!c)throw error(404,'RFC não encontrada.');
 if(c.status!=='aguardando_aprovacao')throw error(409,'RFC não está aguardando aprovação.');
 if(c.author_id===req.user.id)throw error(403,'O implementador não pode aprovar a própria mudança.');
 const {rows:[r]}=await pool.query(`UPDATE changes SET status=$1,approved_by=$2,approved_at=NOW(),implementation_notes=$3 WHERE id=$4 RETURNING *`,[d.approved?'aprovada':'rejeitada',req.user.id,d.reason,c.id]);await changeAudit(c.id,req.user.id,d.approved?'aprovacao':'rejeicao',d.reason);res.json(r);
}));
app.patch('/api/changes/:id/status',auth,isStaff,wrap(async(req,res)=>{
 id.parse(req.params.id);const d=z.object({status:z.enum(['em_execucao','implementada','revertida','encerrada']),notes:str(1200)}).parse(req.body);
 const {rows:[c]}=await pool.query('SELECT * FROM changes WHERE id=$1',[req.params.id]);if(!c)throw error(404,'RFC não encontrada.');
 const valid={aprovada:['em_execucao'],em_execucao:['implementada','revertida'],implementada:['encerrada'],revertida:['encerrada']};
 if(!valid[c.status]?.includes(d.status))throw error(409,'A RFC precisa ser aprovada antes da execução e seguir o fluxo.');
 const {rows:[r]}=await pool.query('UPDATE changes SET status=$1,implementation_notes=$2 WHERE id=$3 RETURNING *',[d.status,d.notes,c.id]);await changeAudit(c.id,req.user.id,d.status,d.notes);res.json(r);
}));
app.get('/api/improvements',auth,isStaff,wrap(async(_req,res)=>{const {rows}=await pool.query('SELECT i.*,u.name AS owner_name FROM improvements i JOIN users u ON u.id=i.owner_id ORDER BY i.created_at DESC');res.json(rows)}));
app.post('/api/improvements',auth,isStaff,wrap(async(req,res)=>{
 const d=z.object({title:str(180),action:str(2000),metric:str(100),goal:str(100),due_date:z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional()}).parse(req.body);
 const {rows:[r]}=await pool.query('INSERT INTO improvements(code,title,action,metric,goal,due_date,owner_id) VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING *',[makeCode('CIR'),d.title,d.action,d.metric,d.goal,d.due_date||null,req.user.id]);res.status(201).json(r);
}));
app.patch('/api/improvements/:id',auth,isStaff,wrap(async(req,res)=>{
 id.parse(req.params.id);const {status}=z.object({status:z.enum(['planejada','em_andamento','concluida','cancelada'])}).parse(req.body);
 const {rows:[r]}=await pool.query('UPDATE improvements SET status=$1 WHERE id=$2 RETURNING *',[status,req.params.id]);if(!r)throw error(404,'Melhoria não encontrada.');res.json(r);
}));
app.get('/api/knowledge',auth,wrap(async(_req,res)=>{const {rows}=await pool.query('SELECT id,title,service,symptoms,solution,safety_notes,created_at FROM knowledge_articles ORDER BY created_at DESC');res.json(rows)}));
app.post('/api/knowledge',auth,isStaff,wrap(async(req,res)=>{
 const d=z.object({title:str(180),service:str(100),symptoms:str(2000),solution:str(3000),safety_notes:z.string().max(2000).default('')}).parse(req.body);
 const {rows:[r]}=await pool.query('INSERT INTO knowledge_articles(title,service,symptoms,solution,safety_notes,created_by) VALUES($1,$2,$3,$4,$5,$6) RETURNING *',[d.title,d.service,d.symptoms,d.solution,d.safety_notes,req.user.id]);res.status(201).json(r);
}));
app.use((_req,res)=>res.status(404).json({error:'Rota não encontrada.'}));
app.use((e,_req,res,_next)=>{
 if(e instanceof ZodError)return res.status(400).json({error:'Dados inválidos.',details:e.issues.map(v=>`${v.path.join('.')}: ${v.message}`)});
 if(e.code==='23505')return res.status(409).json({error:'Registro já existente.'});
 if(e.code==='23503')return res.status(400).json({error:'Referência inválida.'});
 if(e.status)return res.status(e.status).json({error:e.message});
 console.error(e);return res.status(500).json({error:'Erro interno. Consulte os logs do servidor.'});
});
async function boot(){
 const schema=await readFile(fileURLToPath(new URL('./schema.sql',import.meta.url)),'utf8');
 for(let i=0;i<20;i++){
  try{await pool.query('SELECT 1');break}catch(e){if(i===19)throw e;await new Promise(r=>setTimeout(r,1500))}
 }
 await pool.query(schema);await seed(pool);
 const port=Number(process.env.PORT||3000);app.listen(port,'0.0.0.0',()=>console.log(`Nexora API escutando na porta ${port}`));
}
boot().catch(e=>{console.error('Falha de inicialização:',e);process.exit(1)});
