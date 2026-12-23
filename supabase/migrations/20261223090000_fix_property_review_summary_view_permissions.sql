-- Keep the raw review table private. The summary view intentionally runs
-- with its owner's privileges because it exposes only aggregate ratings.
-- With security_invoker=true, callers need direct SELECT on property_reviews,
-- which is intentionally revoked.
ALTER VIEW public.property_review_summaries
  SET (security_invoker = false);

GRANT SELECT ON public.property_review_summaries TO anon, authenticated;
