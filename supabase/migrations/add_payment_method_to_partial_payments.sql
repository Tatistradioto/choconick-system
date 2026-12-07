ALTER TABLE partial_payments
ADD COLUMN IF NOT EXISTS payment_method text DEFAULT 'PIX';
