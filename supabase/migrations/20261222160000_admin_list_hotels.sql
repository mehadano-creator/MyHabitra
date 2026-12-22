CREATE OR REPLACE FUNCTION public.admin_list_hotels()
RETURNS TABLE(
 hotel_id uuid,name text,city text,country text,category text,
 verification_status text,owner_id uuid,currency text,booking_mode text,created_at timestamptz
)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public,auth,pg_temp AS $$
BEGIN
 IF NOT public.is_platform_admin() THEN
  RAISE EXCEPTION 'Administrator access required' USING ERRCODE='42501';
 END IF;
 RETURN QUERY
 SELECT h.id,h.name,h.city,h.country,h.category,h.verification_status,h.owner_id,h.currency,h.booking_mode,h.created_at
 FROM public.hotels h
 ORDER BY CASE WHEN h.verification_status='pending' THEN 0 ELSE 1 END,h.created_at DESC
 LIMIT 500;
END; $$;
REVOKE ALL ON FUNCTION public.admin_list_hotels() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.admin_list_hotels() TO authenticated;
