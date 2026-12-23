-- Protect identity verification and host roles on every relevant profile change.
-- The previous trigger only fired on verified_at updates, allowing an authenticated
-- user to attempt changes to identity_verified_at or roles without invoking the guard.

DROP TRIGGER IF EXISTS profiles_protect_verification ON public.profiles;

CREATE TRIGGER profiles_protect_verification
BEFORE INSERT OR UPDATE OF verified_at, identity_verified_at, roles
ON public.profiles
FOR EACH ROW
EXECUTE FUNCTION public.protect_profile_verification();
