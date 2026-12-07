ALTER TABLE event_payments
ADD COLUMN IF NOT EXISTS payment_date date;
