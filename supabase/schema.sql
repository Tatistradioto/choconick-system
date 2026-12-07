-- ChocoNick - Schema completo do banco (Supabase/PostgreSQL)
-- Execute no SQL Editor do Supabase.
--
-- Este arquivo reflete TUDO o que o código usa hoje. Para um banco que já
-- existe e foi criado com uma versão antiga, rode antes:
--   supabase/migrations/20260831_consolidate_schema.sql
-- (idempotente, só adiciona o que falta).

-- ============================================================
-- profiles - dados da empresa (vinculado ao auth.users)
-- ============================================================
CREATE TABLE IF NOT EXISTS profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  company_name TEXT,
  owner_name TEXT,
  phone TEXT,
  email TEXT,
  address TEXT,
  cnpj TEXT,
  logo_url TEXT,
  pix_key TEXT,
  contract_template TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Users can view own profile" ON profiles;
DROP POLICY IF EXISTS "Users can update own profile" ON profiles;
DROP POLICY IF EXISTS "Users can insert own profile" ON profiles;
CREATE POLICY "Users can view own profile" ON profiles FOR SELECT USING (auth.uid() = id);
CREATE POLICY "Users can update own profile" ON profiles FOR UPDATE USING (auth.uid() = id);
CREATE POLICY "Users can insert own profile" ON profiles FOR INSERT WITH CHECK (auth.uid() = id);

-- ============================================================
-- ingredients - matéria-prima
-- ============================================================
CREATE TABLE IF NOT EXISTS ingredients (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  unit TEXT NOT NULL,
  purchase_price DECIMAL(10,2) NOT NULL,
  grams_per_person DECIMAL(10,2),
  percentage_mix DECIMAL(5,2),
  is_active BOOLEAN DEFAULT TRUE,
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE ingredients ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Users manage own ingredients" ON ingredients;
CREATE POLICY "Users manage own ingredients" ON ingredients
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- ============================================================
-- clients
-- ============================================================
CREATE TABLE IF NOT EXISTS clients (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  phone TEXT,
  email TEXT,
  cpf TEXT,
  cpf_cnpj TEXT,
  address TEXT,
  city TEXT,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE clients ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Users manage own clients" ON clients;
CREATE POLICY "Users manage own clients" ON clients
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- ============================================================
-- events - orçamentos / eventos
-- ============================================================
CREATE TABLE IF NOT EXISTS events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  client_id UUID REFERENCES clients(id) ON DELETE SET NULL,
  event_date DATE,
  event_time TIME,
  event_address TEXT,
  event_city TEXT,
  distance_km DECIMAL(8,2) DEFAULT 0,
  guests_count INTEGER NOT NULL,
  status TEXT DEFAULT 'orcamento',
  status_flow TEXT DEFAULT 'orcamento',
  ingredients_cost DECIMAL(10,2),
  transport_cost DECIMAL(10,2),
  fixed_cost DECIMAL(10,2),
  total_cost DECIMAL(10,2),
  profit_margin DECIMAL(5,2) DEFAULT 35,
  sale_price DECIMAL(10,2),
  price_per_person DECIMAL(10,2),
  -- Pagamento: entrada + restante
  payment_entry DECIMAL(10,2),
  payment_rest DECIMAL(10,2),
  entry_percent DECIMAL(5,2),
  entry_payment_method TEXT DEFAULT 'PIX',
  -- Datas planejadas (definidas no orçamento)
  payment_entry_date DATE,
  payment_rest_date DATE,
  -- Datas reais de recebimento (definidas quando o pagamento entra)
  entry_paid_date DATE,
  rest_paid_date DATE,
  entry_paid BOOLEAN DEFAULT FALSE,
  rest_paid BOOLEAN DEFAULT FALSE,
  rest_paid_partial DECIMAL(10,2) DEFAULT 0,
  notes TEXT,
  internal_notes TEXT,
  mesa_tamanho TEXT,
  budget_number TEXT,
  contract_number TEXT,
  calculator_snapshot JSONB,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE events ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Users manage own events" ON events;
CREATE POLICY "Users manage own events" ON events
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- Numeração ORC-/CTR- única por usuário (evita colisão ao apagar eventos)
CREATE UNIQUE INDEX IF NOT EXISTS events_user_budget_number_uniq
  ON events (user_id, budget_number) WHERE budget_number IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS events_user_contract_number_uniq
  ON events (user_id, contract_number) WHERE contract_number IS NOT NULL;

-- ============================================================
-- event_items - snapshot dos ingredientes usados no orçamento
-- ============================================================
CREATE TABLE IF NOT EXISTS event_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID REFERENCES events(id) ON DELETE CASCADE,
  ingredient_id UUID REFERENCES ingredients(id) ON DELETE SET NULL,
  ingredient_name TEXT,
  quantity_kg DECIMAL(10,3),
  unit_price DECIMAL(10,2),
  total_price DECIMAL(10,2)
);

ALTER TABLE event_items ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Users manage event_items via events" ON event_items;
CREATE POLICY "Users manage event_items via events" ON event_items
  FOR ALL
  USING (EXISTS (SELECT 1 FROM events e WHERE e.id = event_id AND e.user_id = auth.uid()))
  WITH CHECK (EXISTS (SELECT 1 FROM events e WHERE e.id = event_id AND e.user_id = auth.uid()));

-- ============================================================
-- event_payments - pagamentos recebidos (entrada e parcelas do restante)
-- Tabela ÚNICA e oficial de lançamentos financeiros por evento.
-- ============================================================
CREATE TABLE IF NOT EXISTS event_payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID REFERENCES events(id) ON DELETE CASCADE,
  value DECIMAL(10,2) NOT NULL,
  payment_date DATE,
  payment_method TEXT DEFAULT 'PIX',
  type TEXT DEFAULT 'restante', -- 'entrada' | 'restante' | 'adiantamento'
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE event_payments ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Users manage event_payments via events" ON event_payments;
CREATE POLICY "Users manage event_payments via events" ON event_payments
  FOR ALL
  USING (EXISTS (SELECT 1 FROM events e WHERE e.id = event_id AND e.user_id = auth.uid()))
  WITH CHECK (EXISTS (SELECT 1 FROM events e WHERE e.id = event_id AND e.user_id = auth.uid()));

CREATE INDEX IF NOT EXISTS event_payments_event_id_idx ON event_payments (event_id);

-- ============================================================
-- fixed_costs - custos fixos configuráveis
-- ============================================================
CREATE TABLE IF NOT EXISTS fixed_costs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  value DECIMAL(10,2) NOT NULL,
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE fixed_costs ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Users manage own fixed_costs" ON fixed_costs;
CREATE POLICY "Users manage own fixed_costs" ON fixed_costs
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- ============================================================
-- settings - configurações da empresa
-- ============================================================
CREATE TABLE IF NOT EXISTS settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  price_per_km DECIMAL(10,2) DEFAULT 2.50,
  default_profit_margin DECIMAL(5,2) DEFAULT 35,
  whatsapp_template TEXT,
  email_template TEXT,
  contract_clauses TEXT,
  contract_forum TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE settings ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Users manage own settings" ON settings;
CREATE POLICY "Users manage own settings" ON settings
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- ============================================================
-- contracts - contratos gerados
-- ============================================================
CREATE TABLE IF NOT EXISTS contracts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID REFERENCES events(id) ON DELETE CASCADE,
  pdf_url TEXT,
  sent_at TIMESTAMPTZ,
  signed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE contracts ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Users manage contracts via events" ON contracts;
CREATE POLICY "Users manage contracts via events" ON contracts
  FOR ALL
  USING (EXISTS (SELECT 1 FROM events e WHERE e.id = event_id AND e.user_id = auth.uid()))
  WITH CHECK (EXISTS (SELECT 1 FROM events e WHERE e.id = event_id AND e.user_id = auth.uid()));

-- ============================================================
-- expenses - despesas avulsas
-- ============================================================
CREATE TABLE IF NOT EXISTS expenses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  description TEXT,
  amount DECIMAL(10,2),
  category TEXT,
  date DATE,
  event_id UUID REFERENCES events(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE expenses ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Users manage own expenses" ON expenses;
CREATE POLICY "Users manage own expenses" ON expenses
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- ============================================================
-- calendar_events - eventos avulsos / bloqueios na agenda
-- ============================================================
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

ALTER TABLE calendar_events ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Users can manage own calendar events" ON calendar_events;
CREATE POLICY "Users can manage own calendar events" ON calendar_events
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- ============================================================
-- feriados - feriados sincronizados por ano (nacionais + Goiás)
-- ============================================================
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
-- Funções de numeração (ORC-AAAA-NNN / CTR-AAAA-NNN)
-- ============================================================
CREATE OR REPLACE FUNCTION next_budget_number()
RETURNS TEXT AS $$
  SELECT 'ORC-' || to_char(NOW(), 'YYYY') || '-' || lpad((COUNT(*) + 1)::text, 3, '0')
  FROM events WHERE EXTRACT(YEAR FROM created_at) = EXTRACT(YEAR FROM NOW()) AND user_id = auth.uid();
$$ LANGUAGE sql SECURITY DEFINER;

CREATE OR REPLACE FUNCTION next_contract_number()
RETURNS TEXT AS $$
  SELECT 'CTR-' || to_char(NOW(), 'YYYY') || '-' || lpad((COUNT(*) + 1)::text, 3, '0')
  FROM contracts c
  JOIN events e ON e.id = c.event_id
  WHERE EXTRACT(YEAR FROM c.created_at) = EXTRACT(YEAR FROM NOW()) AND e.user_id = auth.uid();
$$ LANGUAGE sql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION next_budget_number() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION next_contract_number() TO authenticated, service_role;

-- ============================================================
-- Trigger: criar profile + settings ao registrar usuário
-- ============================================================
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, email, owner_name, company_name)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.email),
    NEW.raw_user_meta_data->>'company_name'
  )
  ON CONFLICT (id) DO NOTHING;
  INSERT INTO public.settings (user_id) VALUES (NEW.id)
  ON CONFLICT (user_id) DO NOTHING;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION handle_new_user();
