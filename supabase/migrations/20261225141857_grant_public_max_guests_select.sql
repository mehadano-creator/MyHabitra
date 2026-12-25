-- Expose only the declared guest capacity for public rental discovery.
-- RLS remains responsible for deciding which listing rows are visible.
GRANT SELECT (max_guests) ON TABLE public.properties TO anon, authenticated;
