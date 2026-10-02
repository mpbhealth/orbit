-- Fix: Allow profile creation trigger to bypass RLS
-- The handle_new_user() trigger needs to insert into profiles during signup
-- when auth.uid() is not yet available.

-- =============================================================================
-- SOLUTION: Use SECURITY DEFINER with postgres ownership to bypass RLS
-- In Supabase, functions owned by postgres (superuser) bypass RLS when using
-- SECURITY DEFINER. We ensure proper ownership and security settings.
-- =============================================================================

-- Drop the existing trigger and function
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
DROP FUNCTION IF EXISTS handle_new_user();

-- Recreate the function with proper security settings
-- SECURITY DEFINER makes it run as the function owner (postgres = superuser)
-- Superusers bypass RLS, so this insert will work
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS TRIGGER 
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, avatar_url)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1)),
    NEW.raw_user_meta_data->>'avatar_url'
  );
  RETURN NEW;
EXCEPTION
  WHEN unique_violation THEN
    -- Profile already exists, ignore
    RETURN NEW;
  WHEN OTHERS THEN
    -- Log the error but don't fail user creation
    RAISE WARNING 'Failed to create profile for user %: %', NEW.id, SQLERRM;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Ensure function is owned by postgres (superuser) to bypass RLS
ALTER FUNCTION handle_new_user() OWNER TO postgres;

-- Recreate the trigger
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION handle_new_user();

-- Keep the strict RLS policy - users can ONLY insert their own profile
-- The trigger bypasses this because it runs as postgres (superuser)
DROP POLICY IF EXISTS "Users can insert own profile" ON profiles;
CREATE POLICY "Users can insert own profile"
  ON profiles FOR INSERT
  WITH CHECK (auth.uid() = id);

-- This is secure because:
-- 1. Regular API calls require auth.uid() = id (user can only create own profile)
-- 2. The trigger runs as postgres superuser which bypasses RLS entirely
-- 3. No anonymous/unauthenticated users can insert arbitrary profiles

