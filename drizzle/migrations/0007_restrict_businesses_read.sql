DROP POLICY IF EXISTS "Signed-in users read businesses" ON public.businesses;

CREATE POLICY "Read listed collection centers or own row" ON public.businesses
  FOR SELECT
  TO authenticated
  USING (address <> '' OR id = (select auth.uid()));