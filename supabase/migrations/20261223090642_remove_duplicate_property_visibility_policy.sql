-- The original publication guard is already RESTRICTIVE and provides this exact
-- visibility ceiling. Remove the duplicate policy added by the preceding patch.
DROP POLICY IF EXISTS locahome_properties_visibility_ceiling ON public.properties;
