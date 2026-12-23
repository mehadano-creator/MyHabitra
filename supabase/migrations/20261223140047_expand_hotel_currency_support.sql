ALTER TABLE public.hotels DROP CONSTRAINT IF EXISTS hotels_currency_check;
ALTER TABLE public.hotels
  ADD CONSTRAINT hotels_currency_check
  CHECK (currency = ANY (ARRAY[
    'AED','ARS','AUD','BDT','BHD','BRL','CAD','CHF','CLP','CNY','COP','CZK',
    'DKK','DZD','EGP','EUR','GBP','GHS','HKD','HUF','IDR','ILS','INR','IQD',
    'JOD','JPY','KES','KRW','KWD','MAD','MXN','MYR','NGN','NOK','NPR','NZD',
    'OMR','PEN','PHP','PKR','PLN','QAR','RON','SAR','SEK','SGD','THB','TND',
    'TRY','TWD','TZS','UAH','UGX','USD','VND','XOF','XAF','ZAR'
  ]::text[]));

ALTER TABLE public.hotel_room_types DROP CONSTRAINT IF EXISTS hotel_room_types_currency_check;
ALTER TABLE public.hotel_room_types
  ADD CONSTRAINT hotel_room_types_currency_check
  CHECK (currency = ANY (ARRAY[
    'AED','ARS','AUD','BDT','BHD','BRL','CAD','CHF','CLP','CNY','COP','CZK',
    'DKK','DZD','EGP','EUR','GBP','GHS','HKD','HUF','IDR','ILS','INR','IQD',
    'JOD','JPY','KES','KRW','KWD','MAD','MXN','MYR','NGN','NOK','NPR','NZD',
    'OMR','PEN','PHP','PKR','PLN','QAR','RON','SAR','SEK','SGD','THB','TND',
    'TRY','TWD','TZS','UAH','UGX','USD','VND','XOF','XAF','ZAR'
  ]::text[]));

ALTER TABLE public.hotel_rooms DROP CONSTRAINT IF EXISTS hotel_rooms_currency_check;
ALTER TABLE public.hotel_rooms
  ADD CONSTRAINT hotel_rooms_currency_check
  CHECK (currency = ANY (ARRAY[
    'AED','ARS','AUD','BDT','BHD','BRL','CAD','CHF','CLP','CNY','COP','CZK',
    'DKK','DZD','EGP','EUR','GBP','GHS','HKD','HUF','IDR','ILS','INR','IQD',
    'JOD','JPY','KES','KRW','KWD','MAD','MXN','MYR','NGN','NOK','NPR','NZD',
    'OMR','PEN','PHP','PKR','PLN','QAR','RON','SAR','SEK','SGD','THB','TND',
    'TRY','TWD','TZS','UAH','UGX','USD','VND','XOF','XAF','ZAR'
  ]::text[]));

ALTER TABLE public.hotel_bookings DROP CONSTRAINT IF EXISTS hotel_bookings_currency_check;
ALTER TABLE public.hotel_bookings
  ADD CONSTRAINT hotel_bookings_currency_check
  CHECK (currency = ANY (ARRAY[
    'AED','ARS','AUD','BDT','BHD','BRL','CAD','CHF','CLP','CNY','COP','CZK',
    'DKK','DZD','EGP','EUR','GBP','GHS','HKD','HUF','IDR','ILS','INR','IQD',
    'JOD','JPY','KES','KRW','KWD','MAD','MXN','MYR','NGN','NOK','NPR','NZD',
    'OMR','PEN','PHP','PKR','PLN','QAR','RON','SAR','SEK','SGD','THB','TND',
    'TRY','TWD','TZS','UAH','UGX','USD','VND','XOF','XAF','ZAR'
  ]::text[]));
