-- Private payout details for account owners.
-- Access remains restricted by the existing owner-only RLS policy on
-- profile_private_details (user_id = auth.uid()).
ALTER TABLE public.profile_private_details
  ADD COLUMN IF NOT EXISTS bank_account_holder text,
  ADD COLUMN IF NOT EXISTS bank_name text,
  ADD COLUMN IF NOT EXISTS bank_country text,
  ADD COLUMN IF NOT EXISTS bank_rib text,
  ADD COLUMN IF NOT EXISTS bank_iban text,
  ADD COLUMN IF NOT EXISTS bank_swift text;

ALTER TABLE public.profile_private_details
  DROP CONSTRAINT IF EXISTS profile_private_details_bank_rib_valid,
  DROP CONSTRAINT IF EXISTS profile_private_details_bank_iban_valid,
  DROP CONSTRAINT IF EXISTS profile_private_details_bank_swift_valid;

ALTER TABLE public.profile_private_details
  ADD CONSTRAINT profile_private_details_bank_rib_valid
    CHECK (bank_rib IS NULL OR bank_rib ~ '^[0-9]{24}$'),
  ADD CONSTRAINT profile_private_details_bank_iban_valid
    CHECK (bank_iban IS NULL OR bank_iban ~ '^[A-Z0-9]{15,34}$'),
  ADD CONSTRAINT profile_private_details_bank_swift_valid
    CHECK (bank_swift IS NULL OR bank_swift ~ '^[A-Z0-9]{8}([A-Z0-9]{3})?$');
