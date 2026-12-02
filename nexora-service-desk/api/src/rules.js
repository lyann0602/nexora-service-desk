export function priorityFor(impact, urgency) {
 const matrix={alto:{alta:'P1',media:'P2',baixa:'P3'},medio:{alta:'P2',media:'P3',baixa:'P4'},baixo:{alta:'P3',media:'P4',baixa:'P4'}};
 return matrix[impact]?.[urgency] || null;
}
// A janela operacional do cenário acadêmico é 07h–19h BRT, seg–sex.
// O uso fixo de UTC-3 pressupõe o regime sem horário de verão do cenário.
export function addBusinessMinutes(start, minutes) {
 const d = new Date(start); let remaining=minutes;
 let guard=0;
 while(remaining>0 && guard++<10000){
  const local=new Date(d.getTime()-3*3600000);
  const day=local.getUTCDay(); const hour=local.getUTCHours(); const minute=local.getUTCMinutes();
  if(day===0 || day===6){const days=day===6?2:1; local.setUTCDate(local.getUTCDate()+days);local.setUTCHours(7,0,0,0);d.setTime(local.getTime()+3*3600000);continue;}
  if(hour<7){local.setUTCHours(7,0,0,0);d.setTime(local.getTime()+3*3600000);continue;}
  if(hour>=19){local.setUTCDate(local.getUTCDate()+1);local.setUTCHours(7,0,0,0);d.setTime(local.getTime()+3*3600000);continue;}
  const available=(19-hour)*60-minute;
  const step=Math.min(remaining,available);
  d.setTime(d.getTime()+step*60000);remaining-=step;
 }
 if(guard>=10000) throw new Error('Intervalo de SLA inválido');
 return d;
}
export function deadlines(kind,priority,catalogMinutes,at=new Date()) {
 if(kind==='requisicao') return { response_due_at:null,resolution_due_at:addBusinessMinutes(at,catalogMinutes)};
 const config={P1:[10,60,false],P2:[30,240,false],P3:[120,2*12*60,true],P4:[240,5*12*60,true]}[priority];
 if(!config) throw new Error('Prioridade inválida');
 const calc=(m)=>config[2]?addBusinessMinutes(at,m):new Date(at.getTime()+m*60000);
 return {response_due_at:calc(config[0]),resolution_due_at:calc(config[1])};
}
export function roleCanManage(role){return ['n1','n2','gerente','seguranca'].includes(role)}
export function roleCanApprove(role){return ['gerente','seguranca'].includes(role)}
export function canReadTicket(ticket,user){
 if(ticket.restricted && !['gerente','seguranca'].includes(user.role) && ticket.requester_id!==user.id) return false;
 return roleCanManage(user.role) || ticket.requester_id===user.id;
}
