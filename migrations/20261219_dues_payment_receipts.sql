ALTER TABLE "dues"
  ADD COLUMN IF NOT EXISTS "payment_receipt_data" text;
