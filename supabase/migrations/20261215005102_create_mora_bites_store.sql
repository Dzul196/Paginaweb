/*
# Create Mora Bites store foundation

1. New tables
- `categories`: public product categories with name, description, color, sort order, and visibility.
- `products`: catalog items with name, description, price, category, image URL, and visibility.
- `launches`: upcoming releases and public announcements with optional image, description, and publish state.
- `opinions`: customer suggestions and feedback submitted from the public inbox.
- `admin_users`: private allowlist of authenticated users allowed to manage the store.

2. Security model
- Public visitors can read active categories, active products, and published launches.
- Public visitors can submit opinions, but cannot read or change them.
- Authenticated administrators can manage catalog content, launches, and opinions.
- The first authenticated account can claim the initial administrator seat through a guarded database function; later accounts cannot claim it.
- Product images use the public `product-images` bucket for delivery, with uploads and changes restricted to administrators.

3. Grants and row-level security
- Every new table has RLS enabled.
- Grants are limited to the roles and operations used by the application.
- Admin checks are performed inside the database through a SECURITY DEFINER function with a fixed search path.
- Opinion submission uses column-level INSERT privileges so visitors cannot forge moderation fields.

4. Important notes
- No payment records or card data are stored.
- WhatsApp orders remain an external handoff and are not treated as confirmed payments.
- The initial admin claim is intentionally single-use and must be completed by the store owner before inviting other users.
*/

CREATE TABLE IF NOT EXISTS public.categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  description text NOT NULL DEFAULT '',
  accent text NOT NULL DEFAULT 'navy',
  sort_order integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id uuid REFERENCES public.categories(id) ON DELETE SET NULL,
  name text NOT NULL,
  description text NOT NULL DEFAULT '',
  price numeric(10,2) NOT NULL CHECK (price >= 0),
  image_url text NOT NULL DEFAULT '',
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.launches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  description text NOT NULL DEFAULT '',
  image_url text NOT NULL DEFAULT '',
  release_label text NOT NULL DEFAULT 'Muy pronto',
  is_published boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.opinions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  email text NOT NULL DEFAULT '',
  message text NOT NULL,
  status text NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'reviewed')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.admin_users (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS products_category_id_idx ON public.products(category_id);
CREATE INDEX IF NOT EXISTS products_active_idx ON public.products(is_active);
CREATE INDEX IF NOT EXISTS launches_published_idx ON public.launches(is_published);
CREATE INDEX IF NOT EXISTS opinions_created_at_idx ON public.opinions(created_at DESC);

CREATE OR REPLACE FUNCTION public.is_admin()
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

CREATE OR REPLACE FUNCTION public.claim_initial_admin()
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN false;
  END IF;

  IF EXISTS (SELECT 1 FROM public.admin_users) THEN
    RETURN public.is_admin();
  END IF;

  INSERT INTO public.admin_users (user_id) VALUES (auth.uid());
  RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION public.is_admin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated;
REVOKE ALL ON FUNCTION public.claim_initial_admin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.claim_initial_admin() TO authenticated;

ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.launches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.opinions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_users ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON public.categories TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.categories TO authenticated;
GRANT SELECT ON public.products TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.products TO authenticated;
GRANT SELECT ON public.launches TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.launches TO authenticated;
GRANT SELECT ON public.opinions TO authenticated;
GRANT UPDATE, DELETE ON public.opinions TO authenticated;
REVOKE INSERT ON public.opinions FROM anon, authenticated;
GRANT INSERT (name, email, message) ON public.opinions TO anon, authenticated;

DROP POLICY IF EXISTS "Public can read active categories" ON public.categories;
CREATE POLICY "Public can read active categories" ON public.categories FOR SELECT TO anon, authenticated USING (is_active OR public.is_admin());
DROP POLICY IF EXISTS "Admins can add categories" ON public.categories;
CREATE POLICY "Admins can add categories" ON public.categories FOR INSERT TO authenticated WITH CHECK (public.is_admin());
DROP POLICY IF EXISTS "Admins can edit categories" ON public.categories;
CREATE POLICY "Admins can edit categories" ON public.categories FOR UPDATE TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
DROP POLICY IF EXISTS "Admins can remove categories" ON public.categories;
CREATE POLICY "Admins can remove categories" ON public.categories FOR DELETE TO authenticated USING (public.is_admin());

DROP POLICY IF EXISTS "Public can read active products" ON public.products;
CREATE POLICY "Public can read active products" ON public.products FOR SELECT TO anon, authenticated USING (is_active OR public.is_admin());
DROP POLICY IF EXISTS "Admins can add products" ON public.products;
CREATE POLICY "Admins can add products" ON public.products FOR INSERT TO authenticated WITH CHECK (public.is_admin());
DROP POLICY IF EXISTS "Admins can edit products" ON public.products;
CREATE POLICY "Admins can edit products" ON public.products FOR UPDATE TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
DROP POLICY IF EXISTS "Admins can remove products" ON public.products;
CREATE POLICY "Admins can remove products" ON public.products FOR DELETE TO authenticated USING (public.is_admin());

DROP POLICY IF EXISTS "Public can read launches" ON public.launches;
CREATE POLICY "Public can read launches" ON public.launches FOR SELECT TO anon, authenticated USING (is_published OR public.is_admin());
DROP POLICY IF EXISTS "Admins can add launches" ON public.launches;
CREATE POLICY "Admins can add launches" ON public.launches FOR INSERT TO authenticated WITH CHECK (public.is_admin());
DROP POLICY IF EXISTS "Admins can edit launches" ON public.launches;
CREATE POLICY "Admins can edit launches" ON public.launches FOR UPDATE TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
DROP POLICY IF EXISTS "Admins can remove launches" ON public.launches;
CREATE POLICY "Admins can remove launches" ON public.launches FOR DELETE TO authenticated USING (public.is_admin());

DROP POLICY IF EXISTS "Visitors can send opinions" ON public.opinions;
CREATE POLICY "Visitors can send opinions" ON public.opinions FOR INSERT TO anon, authenticated WITH CHECK (status = 'new');
DROP POLICY IF EXISTS "Admins can read opinions" ON public.opinions;
CREATE POLICY "Admins can read opinions" ON public.opinions FOR SELECT TO authenticated USING (public.is_admin());
DROP POLICY IF EXISTS "Admins can update opinions" ON public.opinions;
CREATE POLICY "Admins can update opinions" ON public.opinions FOR UPDATE TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
DROP POLICY IF EXISTS "Admins can delete opinions" ON public.opinions;
CREATE POLICY "Admins can delete opinions" ON public.opinions FOR DELETE TO authenticated USING (public.is_admin());

DROP POLICY IF EXISTS "Admins can read admin users" ON public.admin_users;
CREATE POLICY "Admins can read admin users" ON public.admin_users FOR SELECT TO authenticated USING (public.is_admin());
DROP POLICY IF EXISTS "Admins can add admin users" ON public.admin_users;
CREATE POLICY "Admins can add admin users" ON public.admin_users FOR INSERT TO authenticated WITH CHECK (public.is_admin());
DROP POLICY IF EXISTS "Admins can edit admin users" ON public.admin_users;
CREATE POLICY "Admins can edit admin users" ON public.admin_users FOR UPDATE TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
DROP POLICY IF EXISTS "Admins can remove admin users" ON public.admin_users;
CREATE POLICY "Admins can remove admin users" ON public.admin_users FOR DELETE TO authenticated USING (public.is_admin());

INSERT INTO storage.buckets (id, name, public)
VALUES ('product-images', 'product-images', true)
ON CONFLICT (id) DO UPDATE SET public = true;

DROP POLICY IF EXISTS "Anyone can view product images" ON storage.objects;
CREATE POLICY "Anyone can view product images" ON storage.objects FOR SELECT TO anon, authenticated USING (bucket_id = 'product-images');
DROP POLICY IF EXISTS "Admins can upload product images" ON storage.objects;
CREATE POLICY "Admins can upload product images" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'product-images' AND public.is_admin());
DROP POLICY IF EXISTS "Admins can update product images" ON storage.objects;
CREATE POLICY "Admins can update product images" ON storage.objects FOR UPDATE TO authenticated USING (bucket_id = 'product-images' AND public.is_admin()) WITH CHECK (bucket_id = 'product-images' AND public.is_admin());
DROP POLICY IF EXISTS "Admins can delete product images" ON storage.objects;
CREATE POLICY "Admins can delete product images" ON storage.objects FOR DELETE TO authenticated USING (bucket_id = 'product-images' AND public.is_admin());
