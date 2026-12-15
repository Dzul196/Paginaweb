/*
# Add Mora Bites settings and initial categories

1. New table
- `store_settings`: one shared settings row containing the WhatsApp destination used by checkout.

2. Seeded configuration
- Adds the store's requested categories as editable records, without creating fake products.
- Adds an empty WhatsApp number so the owner can configure it from the admin panel.

3. Security
- Visitors can read the WhatsApp setting needed to create an order link.
- Only authenticated administrators can change settings and categories.
- RLS is enabled with separate CRUD policies and limited grants.
*/

CREATE TABLE IF NOT EXISTS public.store_settings (
  id text PRIMARY KEY DEFAULT 'main',
  whatsapp_number text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.store_settings ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON public.store_settings TO anon, authenticated;
GRANT UPDATE ON public.store_settings TO authenticated;
GRANT INSERT ON public.store_settings TO authenticated;
GRANT DELETE ON public.store_settings TO authenticated;

DROP POLICY IF EXISTS "Public can read store settings" ON public.store_settings;
CREATE POLICY "Public can read store settings" ON public.store_settings FOR SELECT TO anon, authenticated USING (id = 'main');
DROP POLICY IF EXISTS "Admins can add store settings" ON public.store_settings;
CREATE POLICY "Admins can add store settings" ON public.store_settings FOR INSERT TO authenticated WITH CHECK (public.is_admin() AND id = 'main');
DROP POLICY IF EXISTS "Admins can edit store settings" ON public.store_settings;
CREATE POLICY "Admins can edit store settings" ON public.store_settings FOR UPDATE TO authenticated USING (public.is_admin() AND id = 'main') WITH CHECK (public.is_admin() AND id = 'main');
DROP POLICY IF EXISTS "Admins can remove store settings" ON public.store_settings;
CREATE POLICY "Admins can remove store settings" ON public.store_settings FOR DELETE TO authenticated USING (public.is_admin() AND id = 'main');

INSERT INTO public.store_settings (id, whatsapp_number)
VALUES ('main', '')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.categories (name, description, accent, sort_order)
VALUES
  ('Gomitas enchiladas', 'Dulces, picantes y adictivas', 'berry', 1),
  ('Chamoy mora azul', 'El sabor estrella de la casa', 'blue', 2),
  ('Alfajores', 'Capas suaves con mucho cariño', 'cream', 3),
  ('Tostitos y snacks', 'Para compartir sin permiso', 'orange', 4)
ON CONFLICT DO NOTHING;
