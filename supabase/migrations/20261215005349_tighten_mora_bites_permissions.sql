/*
# Tighten Mora Bites permissions

1. Security changes
- Removes inherited broad Data API grants from public and authenticated roles.
- Leaves public visitors with only the reads and opinion submission they need.
- Leaves authenticated administrators with only the catalog, launch, opinion, and settings operations used by the panel.
- Moves the admin-check helper into a private schema so it is not exposed as a public RPC.

2. Function changes
- `private.is_admin()` remains server-enforced and is used by row policies.
- `public.claim_initial_admin()` remains the only client-callable privileged setup action and is restricted to authenticated users.

3. Important notes
- No records are deleted or changed.
- The public catalog continues to show only active or published content.
*/

CREATE SCHEMA IF NOT EXISTS private;

CREATE OR REPLACE FUNCTION private.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.admin_users WHERE user_id = auth.uid()
  );
$$;

REVOKE ALL ON FUNCTION private.is_admin() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION private.is_admin() TO authenticated;

CREATE OR REPLACE FUNCTION public.claim_initial_admin()
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN false;
  END IF;

  IF EXISTS (SELECT 1 FROM public.admin_users) THEN
    RETURN private.is_admin();
  END IF;

  INSERT INTO public.admin_users (user_id) VALUES (auth.uid());
  RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION public.claim_initial_admin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.claim_initial_admin() TO authenticated;

DROP POLICY IF EXISTS "Admins can add categories" ON public.categories;
CREATE POLICY "Admins can add categories" ON public.categories FOR INSERT TO authenticated WITH CHECK (private.is_admin());
DROP POLICY IF EXISTS "Admins can edit categories" ON public.categories;
CREATE POLICY "Admins can edit categories" ON public.categories FOR UPDATE TO authenticated USING (private.is_admin()) WITH CHECK (private.is_admin());
DROP POLICY IF EXISTS "Admins can remove categories" ON public.categories;
CREATE POLICY "Admins can remove categories" ON public.categories FOR DELETE TO authenticated USING (private.is_admin());
DROP POLICY IF EXISTS "Public can read active categories" ON public.categories;
CREATE POLICY "Public can read active categories" ON public.categories FOR SELECT TO anon, authenticated USING (is_active OR private.is_admin());

DROP POLICY IF EXISTS "Admins can add products" ON public.products;
CREATE POLICY "Admins can add products" ON public.products FOR INSERT TO authenticated WITH CHECK (private.is_admin());
DROP POLICY IF EXISTS "Admins can edit products" ON public.products;
CREATE POLICY "Admins can edit products" ON public.products FOR UPDATE TO authenticated USING (private.is_admin()) WITH CHECK (private.is_admin());
DROP POLICY IF EXISTS "Admins can remove products" ON public.products;
CREATE POLICY "Admins can remove products" ON public.products FOR DELETE TO authenticated USING (private.is_admin());
DROP POLICY IF EXISTS "Public can read active products" ON public.products;
CREATE POLICY "Public can read active products" ON public.products FOR SELECT TO anon, authenticated USING (is_active OR private.is_admin());

DROP POLICY IF EXISTS "Admins can add launches" ON public.launches;
CREATE POLICY "Admins can add launches" ON public.launches FOR INSERT TO authenticated WITH CHECK (private.is_admin());
DROP POLICY IF EXISTS "Admins can edit launches" ON public.launches;
CREATE POLICY "Admins can edit launches" ON public.launches FOR UPDATE TO authenticated USING (private.is_admin()) WITH CHECK (private.is_admin());
DROP POLICY IF EXISTS "Admins can remove launches" ON public.launches;
CREATE POLICY "Admins can remove launches" ON public.launches FOR DELETE TO authenticated USING (private.is_admin());
DROP POLICY IF EXISTS "Public can read launches" ON public.launches;
CREATE POLICY "Public can read launches" ON public.launches FOR SELECT TO anon, authenticated USING (is_published OR private.is_admin());

DROP POLICY IF EXISTS "Visitors can send opinions" ON public.opinions;
CREATE POLICY "Visitors can send opinions" ON public.opinions FOR INSERT TO anon, authenticated WITH CHECK (status = 'new');
DROP POLICY IF EXISTS "Admins can read opinions" ON public.opinions;
CREATE POLICY "Admins can read opinions" ON public.opinions FOR SELECT TO authenticated USING (private.is_admin());
DROP POLICY IF EXISTS "Admins can update opinions" ON public.opinions;
CREATE POLICY "Admins can update opinions" ON public.opinions FOR UPDATE TO authenticated USING (private.is_admin()) WITH CHECK (private.is_admin());
DROP POLICY IF EXISTS "Admins can delete opinions" ON public.opinions;
CREATE POLICY "Admins can delete opinions" ON public.opinions FOR DELETE TO authenticated USING (private.is_admin());

DROP POLICY IF EXISTS "Public can read store settings" ON public.store_settings;
CREATE POLICY "Public can read store settings" ON public.store_settings FOR SELECT TO anon, authenticated USING (id = 'main');
DROP POLICY IF EXISTS "Admins can add store settings" ON public.store_settings;
CREATE POLICY "Admins can add store settings" ON public.store_settings FOR INSERT TO authenticated WITH CHECK (private.is_admin() AND id = 'main');
DROP POLICY IF EXISTS "Admins can edit store settings" ON public.store_settings;
CREATE POLICY "Admins can edit store settings" ON public.store_settings FOR UPDATE TO authenticated USING (private.is_admin() AND id = 'main') WITH CHECK (private.is_admin() AND id = 'main');
DROP POLICY IF EXISTS "Admins can remove store settings" ON public.store_settings;
CREATE POLICY "Admins can remove store settings" ON public.store_settings FOR DELETE TO authenticated USING (private.is_admin() AND id = 'main');

DROP POLICY IF EXISTS "Admins can read admin users" ON public.admin_users;
CREATE POLICY "Admins can read admin users" ON public.admin_users FOR SELECT TO authenticated USING (private.is_admin());
DROP POLICY IF EXISTS "Admins can add admin users" ON public.admin_users;
CREATE POLICY "Admins can add admin users" ON public.admin_users FOR INSERT TO authenticated WITH CHECK (private.is_admin());
DROP POLICY IF EXISTS "Admins can edit admin users" ON public.admin_users;
CREATE POLICY "Admins can edit admin users" ON public.admin_users FOR UPDATE TO authenticated USING (private.is_admin()) WITH CHECK (private.is_admin());
DROP POLICY IF EXISTS "Admins can remove admin users" ON public.admin_users;
CREATE POLICY "Admins can remove admin users" ON public.admin_users FOR DELETE TO authenticated USING (private.is_admin());

DROP POLICY IF EXISTS "Admins can upload product images" ON storage.objects;
CREATE POLICY "Admins can upload product images" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'product-images' AND private.is_admin());
DROP POLICY IF EXISTS "Admins can update product images" ON storage.objects;
CREATE POLICY "Admins can update product images" ON storage.objects FOR UPDATE TO authenticated USING (bucket_id = 'product-images' AND private.is_admin()) WITH CHECK (bucket_id = 'product-images' AND private.is_admin());
DROP POLICY IF EXISTS "Admins can delete product images" ON storage.objects;
CREATE POLICY "Admins can delete product images" ON storage.objects FOR DELETE TO authenticated USING (bucket_id = 'product-images' AND private.is_admin());

DROP FUNCTION IF EXISTS public.is_admin();

REVOKE ALL ON public.admin_users FROM anon, authenticated;
REVOKE ALL ON public.categories FROM anon, authenticated;
REVOKE ALL ON public.products FROM anon, authenticated;
REVOKE ALL ON public.launches FROM anon, authenticated;
REVOKE ALL ON public.opinions FROM anon, authenticated;
REVOKE ALL ON public.store_settings FROM anon, authenticated;

GRANT SELECT ON public.categories TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.categories TO authenticated;
GRANT SELECT ON public.products TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.products TO authenticated;
GRANT SELECT ON public.launches TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.launches TO authenticated;
GRANT INSERT (name, email, message) ON public.opinions TO anon, authenticated;
GRANT SELECT, UPDATE, DELETE ON public.opinions TO authenticated;
GRANT SELECT ON public.store_settings TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.store_settings TO authenticated;
