DO $$
BEGIN
  IF to_regclass('public.properties') IS NULL THEN
    RAISE EXCEPTION
      'public.properties must exist before adding advanced search fields';
  END IF;

  IF EXISTS (
    SELECT required_column.column_name
    FROM unnest(ARRAY[
      'title',
      'city',
      'type',
      'price',
      'area',
      'bedrooms',
      'bathrooms',
      'currency',
      'created_at'
    ]) AS required_column(column_name)
    WHERE NOT EXISTS (
      SELECT 1
      FROM pg_attribute
      WHERE attrelid = 'public.properties'::regclass
        AND attname = required_column.column_name
        AND attnum > 0
        AND NOT attisdropped
    )
  ) THEN
    RAISE EXCEPTION
      'Apply the properties and listing-market schema before advanced search';
  END IF;
END;
$$;

ALTER TABLE public.properties
  ADD COLUMN IF NOT EXISTS country text,
  ADD COLUMN IF NOT EXISTS property_type text;

DO $$
DECLARE
  country_type text;
  property_type_type text;
BEGIN
  SELECT data_type
  INTO country_type
  FROM information_schema.columns
  WHERE table_schema = 'public'
    AND table_name = 'properties'
    AND column_name = 'country';

  SELECT data_type
  INTO property_type_type
  FROM information_schema.columns
  WHERE table_schema = 'public'
    AND table_name = 'properties'
    AND column_name = 'property_type';

  IF country_type NOT IN ('text', 'character varying') THEN
    RAISE EXCEPTION
      'public.properties.country must be a text-compatible column';
  END IF;

  IF property_type_type NOT IN ('text', 'character varying') THEN
    RAISE EXCEPTION
      'public.properties.property_type must be a text-compatible column';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conrelid = 'public.properties'::regclass
      AND conname = 'properties_country_allowed'
  ) THEN
    ALTER TABLE public.properties
      ADD CONSTRAINT properties_country_allowed
      CHECK (country IS NULL OR country IN ('Morocco', 'France'))
      NOT VALID;
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conrelid = 'public.properties'::regclass
      AND conname = 'properties_property_type_allowed'
  ) THEN
    ALTER TABLE public.properties
      ADD CONSTRAINT properties_property_type_allowed
      CHECK (
        property_type IS NULL
        OR property_type IN (
          'Apartment',
          'House',
          'Villa',
          'Studio',
          'Land',
          'Commercial',
          'Other'
        )
      )
      NOT VALID;
  END IF;
END;
$$;

CREATE INDEX IF NOT EXISTS properties_search_market_idx
  ON public.properties (country, type, property_type, currency);
CREATE INDEX IF NOT EXISTS properties_search_price_currency_idx
  ON public.properties (currency, price);
CREATE INDEX IF NOT EXISTS properties_search_area_idx
  ON public.properties (area);
CREATE INDEX IF NOT EXISTS properties_search_bedrooms_bathrooms_idx
  ON public.properties (bedrooms, bathrooms);
