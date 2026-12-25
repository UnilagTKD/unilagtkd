-- An admin signs a receipt by typing their name instead of an uploaded signature.
-- Additive and safe to re-run.
ALTER TABLE dues
  ADD COLUMN IF NOT EXISTS receipt_signed_name varchar(255);
