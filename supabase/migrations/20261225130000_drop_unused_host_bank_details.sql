-- The host UI uses the existing owner-private profile_private_details bank fields.
-- Remove the temporary duplicate table created during initial implementation.
drop table if exists public.host_bank_details;
