/*
# Tighten Mora Bites image permissions

1. Security changes
- Removes broad inherited table privileges on `storage.objects` for the product image bucket.
- Keeps public image viewing available for the public catalog.
- Restricts image creation, replacement, and deletion to authenticated administrators through the existing storage policies.

2. Important notes
- This does not remove existing files.
- The bucket stays public for delivery because product photos are intended to appear in the public catalog.
*/

REVOKE ALL ON storage.objects FROM anon, authenticated;
GRANT SELECT ON storage.objects TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON storage.objects TO authenticated;
