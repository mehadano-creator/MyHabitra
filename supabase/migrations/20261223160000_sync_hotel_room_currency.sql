CREATE OR REPLACE FUNCTION public.sync_hotel_room_currency()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NEW.currency IS DISTINCT FROM OLD.currency THEN
    UPDATE public.hotel_room_types
      SET currency = NEW.currency
      WHERE hotel_id = NEW.id AND currency IS DISTINCT FROM NEW.currency;

    UPDATE public.hotel_rooms
      SET currency = NEW.currency
      WHERE hotel_id = NEW.id AND currency IS DISTINCT FROM NEW.currency;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_sync_hotel_room_currency ON public.hotels;
CREATE TRIGGER trg_sync_hotel_room_currency
AFTER UPDATE OF currency ON public.hotels
FOR EACH ROW
EXECUTE FUNCTION public.sync_hotel_room_currency();

COMMENT ON FUNCTION public.sync_hotel_room_currency() IS
'Keeps hotel room type and individual room prices in the same currency as their parent hotel. Historical bookings retain the currency recorded at booking time.';