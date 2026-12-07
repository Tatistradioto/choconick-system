ALTER TABLE events
ADD COLUMN IF NOT EXISTS entry_payment_method text DEFAULT 'PIX';
