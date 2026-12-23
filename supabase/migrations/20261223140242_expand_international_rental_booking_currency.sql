ALTER TABLE public.rental_bookings DROP CONSTRAINT IF EXISTS rental_bookings_currency_check;
ALTER TABLE public.rental_bookings
  ADD CONSTRAINT rental_bookings_currency_check
  CHECK (currency = ANY (ARRAY[
    'AED','ARS','AUD','BDT','BHD','BRL','CAD','CHF','CLP','CNY','COP','CZK',
    'DKK','DZD','EGP','EUR','GBP','GHS','HKD','HUF','IDR','ILS','INR','IQD',
    'JOD','JPY','KES','KRW','KWD','MAD','MXN','MYR','NGN','NOK','NPR','NZD',
    'OMR','PEN','PHP','PKR','PLN','QAR','RON','SAR','SEK','SGD','THB','TND',
    'TRY','TWD','TZS','UAH','UGX','USD','VND','XOF','XAF','ZAR'
  ]::text[]));
