ALTER TABLE public.properties DROP CONSTRAINT IF EXISTS properties_country_allowed;
ALTER TABLE public.properties
  ADD CONSTRAINT properties_country_allowed
  CHECK (country IS NULL OR char_length(btrim(country)) BETWEEN 2 AND 100);

ALTER TABLE public.properties DROP CONSTRAINT IF EXISTS properties_currency_allowed;
ALTER TABLE public.properties
  ADD CONSTRAINT properties_currency_allowed
  CHECK (currency = ANY (ARRAY[
    'AED','ARS','AUD','BDT','BHD','BRL','CAD','CHF','CLP','CNY','COP','CZK',
    'DKK','DZD','EGP','EUR','GBP','GHS','HKD','HUF','IDR','ILS','INR','IQD',
    'JOD','JPY','KES','KRW','KWD','MAD','MXN','MYR','NGN','NOK','NPR','NZD',
    'OMR','PEN','PHP','PKR','PLN','QAR','RON','SAR','SEK','SGD','THB','TND',
    'TRY','TWD','TZS','UAH','UGX','USD','VND','XOF','XAF','ZAR'
  ]::text[]));
