-- Public users can read only published review aggregates and safe rating fields.
-- Keep reviewer identifiers and review comments private in the base table.
ALTER VIEW public.property_review_summaries
  SET (security_invoker = true);

DROP POLICY IF EXISTS public_published_review_ratings_read
  ON public.property_reviews;

CREATE POLICY public_published_review_ratings_read
  ON public.property_reviews
  FOR SELECT
  TO anon, authenticated
  USING (status = 'published');

REVOKE ALL ON TABLE public.property_reviews FROM anon, authenticated;
REVOKE SELECT (property_id, rating, status)
  ON TABLE public.property_reviews FROM anon, authenticated;
GRANT SELECT (property_id, rating, status)
  ON TABLE public.property_reviews TO anon, authenticated;

GRANT SELECT ON public.property_review_summaries TO anon, authenticated;
