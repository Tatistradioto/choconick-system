-- ============================================================
-- ChocoNick - Migração de consolidação (2026-08-31)
--
-- Alinha um banco EXISTENTE com o que o código usa hoje.
-- Idempotente: pode rodar mais de uma vez sem quebrar.
-- Rode no Supabase: SQL Editor > New query > cole tudo > Run.
--
-- PARTE 1 (abaixo): sem blocos DO/$$ — roda sempre.
-- PARTE 2 (no fim, comentada): cópia opcional de partial_payments,
--   usa dollar-quote com tag nomeada ($mig$) por causa de um bug
--   do editor do Supabase com "$$".
-- ============================================================

-- ---------- 1. profiles ----------
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS contract_template TEXT;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW();

-- ---------- 2. clients ----------
ALTER TABLE clients ADD COLUMN IF NOT EXISTS cpf_cnpj TEXT;
ALTER TABLE clients ADD COLUMN IF NOT EXISTS address TEXT;
ALTER TABLE clients ADD COLUMN IF NOT EXISTS city TEXT;

-- ---------- 3. events ----------
ALTER TABLE events ADD COLUMN IF NOT EXISTS status_flow           TEXT DEFAULT 'orcamento';
ALTER TABLE events ADD COLUMN IF NOT EXISTS entry_percent         DECIMAL(5,2);
ALTER TABLE events ADD COLUMN IF NOT EXISTS entry_payment_method  TEXT DEFAULT 'PIX';
ALTER TABLE events ADD COLUMN IF NOT EXISTS payment_entry_date    DATE;
ALTER TABLE events ADD COLUMN IF NOT EXISTS payment_rest_date     DATE;
ALTER TABLE events ADD COLUMN IF NOT EXISTS entry_paid_date       DATE;
ALTER TABLE events ADD COLUMN IF NOT EXISTS rest_paid_date        DATE;
ALTER TABLE events ADD COLUMN IF NOT EXISTS rest_paid_partial     DECIMAL(10,2) DEFAULT 0;
ALTER TABLE events ADD COLUMN IF NOT EXISTS internal_notes        TEXT;
ALTER TABLE events ADD COLUMN IF NOT EXISTS mesa_tamanho          TEXT;
ALTER TABLE events ADD COLUMN IF NOT EXISTS calculator_snapshot   JSONB;

ALTER TABLE events ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Users manage own events" ON events;
CREATE POLICY "Users manage own events" ON events
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- ---------- 4. event_payments (tabela oficial de lançamentos) ----------
CREATE TABLE IF NOT EXISTS event_payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID REFERENCES events(id) ON DELETE CASCADE,
  value DECIMAL(10,2) NOT NULL,
  payment_date DATE,
  payment_method TEXT DEFAULT 'PIX',
  type TEXT DEFAULT 'restante',
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
ALTER TABLE event_payments ADD COLUMN IF NOT EXISTS payment_date   DATE;
ALTER TABLE event_payments ADD COLUMN IF NOT EXISTS payment_method TEXT DEFAULT 'PIX';
ALTER TABLE event_payments ADD COLUMN IF NOT EXISTS type           TEXT DEFAULT 'restante';
ALTER TABLE event_payments ADD COLUMN IF NOT EXISTS notes          TEXT;
ALTER TABLE event_payments ADD COLUMN IF NOT EXISTS created_at     TIMESTAMPTZ DEFAULT NOW();

ALTER TABLE event_payments ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Users manage event_payments via events" ON event_payments;
CREATE POLICY "Users manage event_payments via events" ON event_payments
  FOR ALL
  USING (EXISTS (SELECT 1 FROM events e WHERE e.id = event_id AND e.user_id = auth.uid()))
  WITH CHECK (EXISTS (SELECT 1 FROM events e WHERE e.id = event_id AND e.user_id = auth.uid()));

CREATE INDEX IF NOT EXISTS event_payments_event_id_idx ON event_payments (event_id);

-- ---------- 5. calendar_events ----------
CREATE TABLE IF NOT EXISTS calendar_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  title TEXT NOT NULL,
  description TEXT,
  event_date DATE NOT NULL,
  event_time TIME,
  color TEXT DEFAULT '#6366f1',
  event_type TEXT DEFAULT 'evento',
  bloqueia_data BOOLEAN DEFAULT FALSE,
  recorrencia TEXT DEFAULT 'nunca',
  recorrencia_grupo UUID DEFAULT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
ALTER TABLE calendar_events ADD COLUMN IF NOT EXISTS event_type        TEXT DEFAULT 'evento';
ALTER TABLE calendar_events ADD COLUMN IF NOT EXISTS bloqueia_data     BOOLEAN DEFAULT FALSE;
ALTER TABLE calendar_events ADD COLUMN IF NOT EXISTS recorrencia       TEXT DEFAULT 'nunca';
ALTER TABLE calendar_events ADD COLUMN IF NOT EXISTS recorrencia_grupo UUID DEFAULT NULL;

ALTER TABLE calendar_events ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Users can manage own calendar events" ON calendar_events;
CREATE POLICY "Users can manage own calendar events" ON calendar_events
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- ---------- 6. feriados ----------
CREATE TABLE IF NOT EXISTS feriados (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  titulo TEXT NOT NULL,
  data DATE NOT NULL,
  tipo TEXT DEFAULT 'nacional',
  ano INTEGER NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE feriados ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Users manage own feriados" ON feriados;
CREATE POLICY "Users manage own feriados" ON feriados
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE INDEX IF NOT EXISTS feriados_user_data_idx ON feriados (user_id, data);

-- ============================================================
-- PARTE 2 (OPCIONAL) - só se você já tinha a tabela partial_payments
-- com lançamentos antigos que quer preservar. Rode SEPARADAMENTE.
-- ============================================================
-- DO $mig$
-- BEGIN
--   IF EXISTS (SELECT 1 FROM information_schema.tables
--             WHERE table_schema='public' AND table_name='partial_payments') THEN
--     INSERT INTO event_payments (id, event_id, value, payment_date, payment_method, type, created_at)
--     SELECT pp.id, pp.event_id, pp.value, pp.payment_date,
--            COALESCE(pp.payment_method,'PIX'), 'restante', COALESCE(pp.created_at, NOW())
--     FROM partial_payments pp
--     WHERE NOT EXISTS (SELECT 1 FROM event_payments ep WHERE ep.id = pp.id);
--   END IF;
-- END
-- $mig$;

-- ============================================================
-- PARTE 3 (OPCIONAL) - numeração única por usuário.
-- Só roda se NÃO houver números ORC-/CTR- duplicados hoje.
-- ============================================================
-- CREATE UNIQUE INDEX IF NOT EXISTS events_user_budget_number_uniq
--   ON events (user_id, budget_number) WHERE budget_number IS NOT NULL;
-- CREATE UNIQUE INDEX IF NOT EXISTS events_user_contract_number_uniq
--   ON events (user_id, contract_number) WHERE contract_number IS NOT NULL;
