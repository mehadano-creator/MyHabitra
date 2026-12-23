-- Support the active Morocco/France markets in hotel listings.
-- A hotel's currency is the source of truth for all of its room prices.
ALTER TABLE public.hotels ADD COLUMN IF NOT EXISTS country text NOT NULL DEFAULT 'Morocco';
ALTER TABLE public.hotels DROP CONSTRAINT IF EXISTS hotels_currency_check;
ALTER TABLE public.hotels ADD CONSTRAINT hotels_currency_check CHECK(currency IN ('MAD','EUR'));
ALTER TABLE public.hotel_room_types DROP CONSTRAINT IF EXISTS hotel_room_types_currency_check;
ALTER TABLE public.hotel_room_types ADD CONSTRAINT hotel_room_types_currency_check CHECK(currency IN ('MAD','EUR'));
ALTER TABLE public.hotel_rooms DROP CONSTRAINT IF EXISTS hotel_rooms_currency_check;
ALTER TABLE public.hotel_rooms ADD CONSTRAINT hotel_rooms_currency_check CHECK(currency IN ('MAD','EUR'));

CREATE OR REPLACE FUNCTION public.validate_hotel_room_currency()
RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
DECLARE v_currency text;
BEGIN
 SELECT currency INTO v_currency FROM public.hotels WHERE id=NEW.hotel_id;
 IF v_currency IS NULL THEN RAISE EXCEPTION 'Hotel not found'; END IF;
 IF NEW.currency<>v_currency THEN RAISE EXCEPTION 'Room currency must match hotel currency (%)',v_currency; END IF;
 RETURN NEW;
END; $$;
DROP TRIGGER IF EXISTS validate_hotel_room_type_currency ON public.hotel_room_types;
CREATE TRIGGER validate_hotel_room_type_currency BEFORE INSERT OR UPDATE OF hotel_id,currency ON public.hotel_room_types
FOR EACH ROW EXECUTE FUNCTION public.validate_hotel_room_currency();
DROP TRIGGER IF EXISTS validate_hotel_room_currency ON public.hotel_rooms;
CREATE TRIGGER validate_hotel_room_currency BEFORE INSERT OR UPDATE OF hotel_id,currency ON public.hotel_rooms
FOR EACH ROW EXECUTE FUNCTION public.validate_hotel_room_currency();

CREATE OR REPLACE FUNCTION public.validate_hotel_currency_change()
RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
BEGIN
 IF EXISTS(SELECT 1 FROM public.hotel_room_types WHERE hotel_id=NEW.id AND currency<>NEW.currency)
 OR EXISTS(SELECT 1 FROM public.hotel_rooms WHERE hotel_id=NEW.id AND currency<>NEW.currency) THEN
  RAISE EXCEPTION 'Update room currencies before changing hotel currency';
 END IF;
 RETURN NEW;
END; $$;
DROP TRIGGER IF EXISTS validate_hotel_currency_change ON public.hotels;
CREATE TRIGGER validate_hotel_currency_change BEFORE UPDATE OF currency ON public.hotels
FOR EACH ROW EXECUTE FUNCTION public.validate_hotel_currency_change();


-- Keep room prices in sync if the hotel owner changes the hotel's currency.

CREATE OR REPLACE FUNCTION public.validate_hotel_currency_change()
RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
BEGIN
 UPDATE public.hotel_room_types SET currency=NEW.currency
 WHERE hotel_id=NEW.id AND currency<>NEW.currency;
 UPDATE public.hotel_rooms SET currency=NEW.currency
 WHERE hotel_id=NEW.id AND currency<>NEW.currency;
 RETURN NEW;
END; $$;
DROP TRIGGER IF EXISTS validate_hotel_currency_change ON public.hotels;
CREATE TRIGGER validate_hotel_currency_change AFTER UPDATE OF currency ON public.hotels
FOR EACH ROW EXECUTE FUNCTION public.validate_hotel_currency_change();

