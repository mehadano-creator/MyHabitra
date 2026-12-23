-- RLS policies on public hotel listings call this boolean-only helper.
-- For anonymous requests auth.uid() is NULL, so the function returns false;
-- it reveals no administrator identity or private data.
GRANT EXECUTE ON FUNCTION public.is_platform_admin() TO anon;
