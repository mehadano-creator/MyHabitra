DO $migration$
DECLARE
  v_definition text;
  v_old text := 'v_listing.currency NOT IN (''MAD'', ''EUR'')';
  v_new text := $new$NOT (v_listing.currency = ANY (ARRAY['AED', 'ARS', 'AUD', 'BDT', 'BHD', 'BRL', 'CAD', 'CHF', 'CLP', 'CNY', 'COP', 'CZK', 'DKK', 'DZD', 'EGP', 'EUR', 'GBP', 'GHS', 'HKD', 'HUF', 'IDR', 'ILS', 'INR', 'IQD', 'JOD', 'JPY', 'KES', 'KRW', 'KWD', 'MAD', 'MXN', 'MYR', 'NGN', 'NOK', 'NPR', 'NZD', 'OMR', 'PEN', 'PHP', 'PKR', 'PLN', 'QAR', 'RON', 'SAR', 'SEK', 'SGD', 'THB', 'TND', 'TRY', 'TWD', 'TZS', 'UAH', 'UGX', 'USD', 'VND', 'XOF', 'XAF', 'ZAR']::text[]))$new$;
BEGIN
  SELECT pg_get_functiondef('public.request_rental_booking(bigint,date,date,text)'::regprocedure)
    INTO v_definition;
  IF position(v_old in v_definition) = 0 THEN
    RAISE EXCEPTION 'Expected legacy currency validation was not found; migration stopped safely';
  END IF;
  v_definition := replace(v_definition, v_old, v_new);
  EXECUTE v_definition;
END;
$migration$;