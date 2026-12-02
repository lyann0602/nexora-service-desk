CREATE TABLE IF NOT EXISTS users (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(), name TEXT NOT NULL, email TEXT NOT NULL UNIQUE,
 password_hash TEXT NOT NULL, role TEXT NOT NULL CHECK (role IN ('solicitante','n1','n2','gerente','seguranca')),
 area TEXT NOT NULL DEFAULT 'Operações', active BOOLEAN NOT NULL DEFAULT TRUE, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS catalog_items (
 id TEXT PRIMARY KEY, title TEXT NOT NULL, description TEXT NOT NULL, approver TEXT NOT NULL,
 executor TEXT NOT NULL, target_minutes INTEGER NOT NULL CHECK(target_minutes>0), eligibility TEXT NOT NULL,
 requires_approval BOOLEAN NOT NULL DEFAULT FALSE, active BOOLEAN NOT NULL DEFAULT TRUE
);
CREATE TABLE IF NOT EXISTS tickets (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(), code TEXT NOT NULL UNIQUE,
 kind TEXT NOT NULL CHECK(kind IN ('incidente','requisicao')), title TEXT NOT NULL,
 description TEXT NOT NULL, service TEXT NOT NULL, catalog_id TEXT REFERENCES catalog_items(id),
 requester_id UUID NOT NULL REFERENCES users(id), assignee_id UUID REFERENCES users(id),
 impact TEXT CHECK(impact IN ('alto','medio','baixo')), urgency TEXT CHECK(urgency IN ('alta','media','baixa')),
 priority TEXT CHECK(priority IN ('P1','P2','P3','P4')), restricted BOOLEAN NOT NULL DEFAULT FALSE,
 status TEXT NOT NULL CHECK(status IN ('novo','em_triagem','aguardando_aprovacao','em_execucao','aguardando_validacao','concluido','negado','cancelado')) DEFAULT 'novo',
 response_due_at TIMESTAMPTZ, resolution_due_at TIMESTAMPTZ, first_response_at TIMESTAMPTZ,
 resolved_at TIMESTAMPTZ, csat INTEGER CHECK(csat BETWEEN 1 AND 5), fcr BOOLEAN NOT NULL DEFAULT FALSE,
 approved_by UUID REFERENCES users(id), approved_at TIMESTAMPTZ,
 created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS ticket_events (
 id BIGSERIAL PRIMARY KEY, ticket_id UUID NOT NULL REFERENCES tickets(id) ON DELETE CASCADE,
 actor_id UUID REFERENCES users(id), action TEXT NOT NULL, detail TEXT NOT NULL,
 created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS ticket_comments (
 id BIGSERIAL PRIMARY KEY, ticket_id UUID NOT NULL REFERENCES tickets(id) ON DELETE CASCADE,
 author_id UUID NOT NULL REFERENCES users(id), body TEXT NOT NULL,
 created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS problems (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(), code TEXT NOT NULL UNIQUE, title TEXT NOT NULL,
 service TEXT NOT NULL, symptom TEXT NOT NULL, root_cause TEXT NOT NULL DEFAULT 'Em investigação',
 workaround TEXT NOT NULL DEFAULT 'Não definido', status TEXT NOT NULL DEFAULT 'aberto'
 CHECK(status IN ('aberto','investigando','erro_conhecido','resolvido')),
 owner_id UUID NOT NULL REFERENCES users(id), ticket_id UUID REFERENCES tickets(id),
 created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS changes (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(), code TEXT NOT NULL UNIQUE,
 title TEXT NOT NULL, change_type TEXT NOT NULL CHECK(change_type IN ('padrao','normal','emergencial')),
 service TEXT NOT NULL, justification TEXT NOT NULL, risk TEXT NOT NULL, test_plan TEXT NOT NULL,
 rollback_plan TEXT NOT NULL, window_start TIMESTAMPTZ, window_end TIMESTAMPTZ,
 status TEXT NOT NULL DEFAULT 'aguardando_aprovacao' CHECK(status IN ('rascunho','aguardando_aprovacao','aprovada','rejeitada','em_execucao','implementada','revertida','encerrada')),
 author_id UUID NOT NULL REFERENCES users(id), approved_by UUID REFERENCES users(id), approved_at TIMESTAMPTZ,
 implementation_notes TEXT, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS change_events (
 id BIGSERIAL PRIMARY KEY, change_id UUID NOT NULL REFERENCES changes(id) ON DELETE CASCADE,
 actor_id UUID REFERENCES users(id), action TEXT NOT NULL, detail TEXT NOT NULL,
 created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS ix_change_events ON change_events(change_id,created_at DESC);
CREATE TABLE IF NOT EXISTS improvements (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(), code TEXT NOT NULL UNIQUE,
 title TEXT NOT NULL, action TEXT NOT NULL, metric TEXT NOT NULL, goal TEXT NOT NULL,
 status TEXT NOT NULL DEFAULT 'planejada' CHECK(status IN ('planejada','em_andamento','concluida','cancelada')),
 owner_id UUID NOT NULL REFERENCES users(id), due_date DATE, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS knowledge_articles (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(), title TEXT NOT NULL, service TEXT NOT NULL,
 symptoms TEXT NOT NULL, solution TEXT NOT NULL, safety_notes TEXT NOT NULL DEFAULT '',
 created_by UUID REFERENCES users(id), created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS ix_ticket_status ON tickets(status,created_at DESC);
CREATE INDEX IF NOT EXISTS ix_ticket_requester ON tickets(requester_id,created_at DESC);
CREATE INDEX IF NOT EXISTS ix_events_ticket ON ticket_events(ticket_id,created_at DESC);
CREATE INDEX IF NOT EXISTS ix_tickets_priority ON tickets(priority,created_at DESC);
