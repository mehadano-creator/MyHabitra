-- Trigger functions are invoked by PostgreSQL through their triggers, not by API callers.
-- Remove the default callable grant from the hotel verification guard.
REVOKE ALL ON FUNCTION public.protect_hotel_verification() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.protect_hotel_verification() FROM anon;
REVOKE ALL ON FUNCTION public.protect_hotel_verification() FROM authenticated;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_trigger
    WHERE tgfoid = 'public.protect_hotel_verification()'::regprocedure
      AND NOT tgisinternal
  ) THEN
    RAISE EXCEPTION 'Expected hotel verification protection trigger is missing';
  END IF;

  IF has_function_privilege('anon', 'public.protect_hotel_verification()', 'EXECUTE')
     OR has_function_privilege('authenticated', 'public.protect_hotel_verification()', 'EXECUTE') THEN
    RAISE EXCEPTION 'Hotel verification trigger function is still directly executable';
  END IF;
END;
$$;