import {test} from 'node:test';import assert from 'node:assert/strict';
import {priorityFor,addBusinessMinutes,deadlines,canReadTicket} from '../src/rules.js';
test('matriz impacto × urgência reflete P1–P4 da proposta',()=>{
 assert.equal(priorityFor('alto','alta'),'P1');assert.equal(priorityFor('alto','media'),'P2');
 assert.equal(priorityFor('medio','baixa'),'P4');assert.equal(priorityFor('baixo','alta'),'P3');
});
test('SLA útil passa de sexta às 18h para segunda às 8h',()=>{
 const from=new Date('2026-10-30T21:00:00Z'); // sexta 18h BRT
 assert.equal(addBusinessMinutes(from,120).toISOString(),'2026-11-02T11:00:00.000Z');
});
test('P1 contabiliza horas corridas e requisição é útil',()=>{
 const at=new Date('2026-10-30T21:00:00Z');
 assert.equal(deadlines('incidente','P1',0,at).resolution_due_at.toISOString(),'2026-10-30T22:00:00.000Z');
 assert.equal(deadlines('requisicao',null,120,at).resolution_due_at.toISOString(),'2026-11-02T11:00:00.000Z');
});
test('chamado restrito não é visível a todo atendente',()=>{
 assert.equal(canReadTicket({restricted:true,requester_id:'u2'},{id:'u1',role:'n1'}),false);
 assert.equal(canReadTicket({restricted:true,requester_id:'u2'},{id:'u1',role:'seguranca'}),true);
});
