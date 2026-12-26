-- Safe, additive rental promotion support. Existing listings and bookings are preserved.
ALTER TABLE public.properties
  ADD COLUMN IF NOT EXISTS discount_percent numeric(5,2),
  ADD COLUMN IF NOT EXISTS discount_start date,
  ADD COLUMN IF NOT EXISTS discount_end date;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='public.properties'::regclass AND conname='properties_discount_percent_valid') THEN
    ALTER TABLE public.properties ADD CONSTRAINT properties_discount_percent_valid
      CHECK (discount_percent IS NULL OR discount_percent BETWEEN 1 AND 80) NOT VALID;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='public.properties'::regclass AND conname='properties_discount_dates_valid') THEN
    ALTER TABLE public.properties ADD CONSTRAINT properties_discount_dates_valid
      CHECK ((discount_start IS NULL OR discount_end IS NULL OR discount_start <= discount_end)) NOT VALID;
  END IF;
END $$;

CREATE OR REPLACE FUNCTION public.apply_rental_listing_discount_to_booking()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  listing_row record;
  units integer;
  effective_price numeric;
BEGIN
  SELECT price, currency, rental_period, discount_percent, discount_start, discount_end
    INTO listing_row
    FROM public.properties
   WHERE id = NEW.property_id
   FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Rental listing not found';
  END IF;

  effective_price := listing_row.price::numeric;
  IF listing_row.discount_percent IS NOT NULL
     AND listing_row.discount_percent BETWEEN 1 AND 80
     AND (listing_row.discount_start IS NULL OR NEW.check_in >= listing_row.discount_start)
     AND (listing_row.discount_end IS NULL OR NEW.check_out - 1 <= listing_row.discount_end) THEN
    effective_price := round(effective_price * (1 - listing_row.discount_percent / 100), 2);
  END IF;

  units := CASE NEW.rental_period
    WHEN 'daily' THEN NEW.check_out - NEW.check_in
    WHEN 'weekly' THEN ceil((NEW.check_out - NEW.check_in)::numeric / 7)::integer
    WHEN 'monthly' THEN ceil((NEW.check_out - NEW.check_in)::numeric / 30)::integer
    WHEN 'yearly' THEN ceil((NEW.check_out - NEW.check_in)::numeric / 365)::integer
    ELSE 0
  END;
  IF units <= 0 OR effective_price <= 0 THEN
    RAISE EXCEPTION 'Invalid rental price or period';
  END IF;

  NEW.unit_price := effective_price;
  NEW.total_price := round(effective_price * units, 2);
  NEW.currency := listing_row.currency;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.apply_rental_listing_discount_to_booking() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS rental_booking_apply_listing_discount ON public.rental_bookings;
CREATE TRIGGER rental_booking_apply_listing_discount
BEFORE INSERT ON public.rental_bookings
FOR EACH ROW EXECUTE FUNCTION public.apply_rental_listing_discount_to_booking();
