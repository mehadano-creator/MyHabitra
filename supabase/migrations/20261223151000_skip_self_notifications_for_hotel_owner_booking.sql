do $$
declare
  v_definition text;
  v_start integer;
  v_relative_end integer;
  v_end integer;
  v_block text;
begin
  v_definition := pg_get_functiondef('public.create_hotel_booking'::regproc);
  v_start := strpos(v_definition, '  IF p_booking_mode = ''instant'' THEN' || E'\n    INSERT INTO public.notifications');
  v_relative_end := position(E'\n\n  RETURN v_booking_id;' in substring(v_definition from v_start));
  if v_start = 0 or v_relative_end = 0 then
    raise exception 'Could not locate hotel booking notification block';
  end if;
  v_end := v_start + v_relative_end - 1;
  v_block := substring(v_definition from v_start for v_end - v_start);
  v_definition := overlay(
    v_definition placing
      '  IF v_hotel.owner_id <> v_guest THEN' || E'\n' ||
      '  ' || replace(v_block, E'\n', E'\n  ') || E'\n' ||
      '  END IF;'
    from v_start for v_end - v_start
  );
  execute v_definition;
end;
$$;