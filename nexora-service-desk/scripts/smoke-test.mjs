// Executar após docker compose up --build -d: node scripts/smoke-test.mjs
// Atenção: cria registros fictícios de teste no banco.
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const contents=readFileSync(new URL('../.env',import.meta.url),'utf8');
const env=Object.fromEntries(contents.split(/\r?\n/).filter(x=>x.includes('=')&&!x.startsWith('#')).map(x=>{const i=x.indexOf('=');return[x.slice(0,i),x.slice(i+1)]}));
const password=process.env.DEMO_PASSWORD||env.DEMO_PASSWORD;
const url=process.env.BASE_URL||'http://localhost:8080';
async function request(path,method='GET',data,cookie=''){
 const res=await fetch(url+'/api'+path,{method,headers:{...(data?{'content-type':'application/json'}:{}),...(cookie?{cookie}:{})},body:data?JSON.stringify(data):undefined});
 const payload=await res.json().catch(()=>({}));
 return {status:res.status,headers:res.headers,payload};
}
async function login(email){
 const r=await request('/auth/login','POST',{email,password});assert.equal(r.status,200,JSON.stringify(r.payload));
 const cookie=r.headers.get('set-cookie')?.split(';')[0];assert.ok(cookie,'Cookie de sessão ausente');return cookie;
}
console.log('Validando Nexora em',url);
const health=await request('/health');assert.equal(health.status,200);
const requester=await login('solicitante@nexora.local');
const catalog=await request('/catalog','GET',undefined,requester);assert.equal(catalog.status,200);assert.ok(catalog.payload.length>=7);
const inc=await request('/tickets','POST',{kind:'incidente',title:'Teste integrado — latência no Pix',description:'Falha simulada para validação do ciclo de atendimento de ponta a ponta.',service:'Pix',impact:'alto',urgency:'alta',restricted:false},requester);
assert.equal(inc.status,201,JSON.stringify(inc.payload));assert.equal(inc.payload.priority,'P1');
const ticket=await request(`/tickets/${inc.payload.id}`,'GET',undefined,requester);assert.equal(ticket.status,200);
const req=await request('/tickets','POST',{kind:'requisicao',title:'Acesso de leitura em ambiente de teste',description:'Validar fluxo separado de aprovação e de execução da requisição.',service:'Painel Pix',catalog_id:'REQ-03',restricted:false},requester);
assert.equal(req.status,201,JSON.stringify(req.payload));assert.equal(req.payload.status,'aguardando_aprovacao');assert.equal(req.payload.resolution_due_at,null);
const manager=await login('gerente@nexora.local');
const approval=await request(`/tickets/${req.payload.id}/approve`,'POST',{approved:true,reason:'Teste integrado de autorização por gerente.'},manager);
assert.equal(approval.status,200,JSON.stringify(approval.payload));assert.equal(approval.payload.status,'em_execucao');assert.ok(approval.payload.resolution_due_at);
const n2=await login('n2@nexora.local');
const change=await request('/changes','POST',{title:'RFC de validação de integração',change_type:'normal',service:'Pix',justification:'Exercitar as regras de controle e registro de mudanças.',risk:'Risco de regressão em fluxo de teste, sem dados reais.',test_plan:'Executar validações com dados sintéticos e observar resultados.',rollback_plan:'Restaurar parâmetros anteriores, revisar logs e validar métricas.',window_start:'2026-12-13T05:00:00.000Z',window_end:'2026-12-13T05:30:00.000Z'},n2);
assert.equal(change.status,201,JSON.stringify(change.payload));
const self=await request(`/changes/${change.payload.id}/decision`,'POST',{approved:true,reason:'Teste de autoaprovação, que deve ser bloqueada.'},n2);assert.equal(self.status,403);
const decision=await request(`/changes/${change.payload.id}/decision`,'POST',{approved:true,reason:'Autorizada no cenário sintético de teste.'},manager);assert.equal(decision.status,200);
const execution=await request(`/changes/${change.payload.id}/status`,'PATCH',{status:'em_execucao',notes:'Início da execução registrada pelo especialista no teste.'},n2);assert.equal(execution.status,200);
const changes=await request('/changes','GET',undefined,manager);const found=changes.payload.find(x=>x.id===change.payload.id);assert.ok(found.events?.length>=3);
const dashboard=await request('/dashboard','GET',undefined,manager);assert.equal(dashboard.status,200);
console.log('✅ Testes HTTP de login, catálogo, incidente P1, aprovação, SLA, RFC e auditoria concluídos.');
console.log('Registros criados:',inc.payload.code,req.payload.code,change.payload.code);
