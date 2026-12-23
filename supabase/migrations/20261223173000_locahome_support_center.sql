CREATE TABLE IF NOT EXISTS public.support_tickets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  category text NOT NULL CHECK (category IN ('booking','property','hotel','account','payment','safety','other')),
  subject text NOT NULL CHECK (char_length(btrim(subject)) BETWEEN 4 AND 160),
  message text NOT NULL CHECK (char_length(btrim(message)) BETWEEN 10 AND 4000),
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open','answered','closed')),
  admin_reply text CHECK (admin_reply IS NULL OR char_length(admin_reply) <= 4000),
  replied_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  replied_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS support_tickets_user_created_idx ON public.support_tickets(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS support_tickets_status_created_idx ON public.support_tickets(status, created_at DESC);
ALTER TABLE public.support_tickets ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.support_tickets FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON TABLE public.support_tickets TO service_role;

CREATE OR REPLACE FUNCTION public.submit_support_ticket(p_category text,p_subject text,p_message text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE ticket_id uuid;
BEGIN
  IF auth.uid() IS NULL OR public.is_user_suspended() THEN
    RAISE EXCEPTION 'Sign in with an active account to contact support' USING ERRCODE='42501';
  END IF;
  IF p_category IS NULL OR p_category NOT IN ('booking','property','hotel','account','payment','safety','other')
    OR char_length(btrim(coalesce(p_subject,''))) NOT BETWEEN 4 AND 160
    OR char_length(btrim(coalesce(p_message,''))) NOT BETWEEN 10 AND 4000 THEN
    RAISE EXCEPTION 'Choose a category and enter a subject and message' USING ERRCODE='22023';
  END IF;
  INSERT INTO public.support_tickets(user_id,category,subject,message)
  VALUES(auth.uid(),p_category,btrim(p_subject),btrim(p_message)) RETURNING id INTO ticket_id;
  RETURN ticket_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.get_my_support_tickets()
RETURNS TABLE(id uuid,category text,subject text,message text,status text,admin_reply text,replied_at timestamptz,created_at timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT t.id,t.category,t.subject,t.message,t.status,t.admin_reply,t.replied_at,t.created_at
  FROM public.support_tickets t WHERE t.user_id=(SELECT auth.uid())
  ORDER BY t.created_at DESC LIMIT 100;
$$;

CREATE OR REPLACE FUNCTION public.admin_list_support_tickets()
RETURNS TABLE(id uuid,user_id uuid,user_email text,category text,subject text,message text,status text,admin_reply text,created_at timestamptz)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
  IF NOT public.is_platform_admin() THEN RAISE EXCEPTION 'Administrator access required' USING ERRCODE='42501'; END IF;
  RETURN QUERY
  SELECT t.id,t.user_id,u.email::text,t.category,t.subject,t.message,t.status,t.admin_reply,t.created_at
  FROM public.support_tickets t JOIN auth.users u ON u.id=t.user_id
  ORDER BY CASE WHEN t.status='open' THEN 0 WHEN t.status='answered' THEN 1 ELSE 2 END,t.created_at DESC LIMIT 500;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_reply_support_ticket(p_ticket_id uuid,p_reply text,p_status text DEFAULT 'answered')
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
  IF NOT public.is_platform_admin() THEN RAISE EXCEPTION 'Administrator access required' USING ERRCODE='42501'; END IF;
  IF char_length(btrim(coalesce(p_reply,''))) NOT BETWEEN 1 AND 4000 OR p_status NOT IN ('answered','closed') THEN
    RAISE EXCEPTION 'Enter a reply and choose a valid ticket status' USING ERRCODE='22023';
  END IF;
  UPDATE public.support_tickets SET admin_reply=btrim(p_reply),replied_by=auth.uid(),replied_at=now(),status=p_status,updated_at=now()
  WHERE id=p_ticket_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Support ticket not found' USING ERRCODE='P0002'; END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.submit_support_ticket(text,text,text) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.get_my_support_tickets() FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.admin_list_support_tickets() FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.admin_reply_support_ticket(uuid,text,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.submit_support_ticket(text,text,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_my_support_tickets() TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_list_support_tickets() TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_reply_support_ticket(uuid,text,text) TO authenticated;