-- Promote the first admin directly in Supabase SQL Editor.
-- Replace 'admin@example.com' with your registered user's email address.

UPDATE public.profiles
SET role = 'admin'
WHERE id = (
  SELECT id
  FROM auth.users
  WHERE lower(email) = lower('kea.nguyenphuoc@gmail.com')
  LIMIT 1
);
