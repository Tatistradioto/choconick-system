ALTER TABLE calendar_events
ADD COLUMN IF NOT EXISTS recorrencia text DEFAULT 'nunca',
ADD COLUMN IF NOT EXISTS recorrencia_grupo uuid DEFAULT NULL;
