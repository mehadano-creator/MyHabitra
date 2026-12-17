DO $$
BEGIN
  IF to_regclass('public.properties') IS NULL THEN
    RAISE EXCEPTION
      'public.properties must exist before adding property photo galleries';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'properties'
      AND column_name = 'image'
      AND data_type NOT IN ('text', 'character varying')
  ) THEN
    RAISE EXCEPTION
      'public.properties.image must be a text-compatible column';
  END IF;
END;
$$;

ALTER TABLE public.properties
  ADD COLUMN IF NOT EXISTS images text[] NOT NULL DEFAULT ARRAY[]::text[];

DO $$
DECLARE
  images_type text;
  has_legacy_image boolean;
BEGIN
  SELECT udt_name
  INTO images_type
  FROM information_schema.columns
  WHERE table_schema = 'public'
    AND table_name = 'properties'
    AND column_name = 'images';

  IF images_type IS DISTINCT FROM '_text' THEN
    RAISE EXCEPTION
      'public.properties.images must be a text[] column';
  END IF;

  UPDATE public.properties
  SET images = ARRAY[]::text[]
  WHERE images IS NULL;

  SELECT EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'properties'
      AND column_name = 'image'
  )
  INTO has_legacy_image;

  IF has_legacy_image THEN
    EXECUTE $backfill$
      UPDATE public.properties
      SET images = ARRAY[image::text]
      WHERE cardinality(images) = 0
        AND image IS NOT NULL
        AND btrim(image::text) <> ''
    $backfill$;
  END IF;
END;
$$;

ALTER TABLE public.properties
  ALTER COLUMN images SET DEFAULT ARRAY[]::text[],
  ALTER COLUMN images SET NOT NULL;
