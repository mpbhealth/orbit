#!/usr/bin/env node
/**
 * Reset password for a user
 */

import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseServiceKey) {
  console.error('❌ Missing environment variables');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseServiceKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

async function resetPassword(email, newPassword) {
  console.log(`\n🔐 Resetting password for: ${email}`);
  
  // Get user by email
  const { data: users } = await supabase.auth.admin.listUsers();
  const user = users?.users?.find(u => u.email === email);
  
  if (!user) {
    console.log(`   ❌ User not found: ${email}`);
    return false;
  }
  
  console.log(`   Found user: ${user.id}`);
  
  // Update password
  const { error } = await supabase.auth.admin.updateUserById(user.id, {
    password: newPassword,
    email_confirm: true,
  });
  
  if (error) {
    console.log(`   ❌ Error: ${error.message}`);
    return false;
  }
  
  console.log(`   ✅ Password reset successfully!`);
  return true;
}

async function main() {
  console.log('🔑 Password Reset Script');
  console.log('========================');
  
  const newPassword = 'OrbitAdmin2024!';
  
  await resetPassword('catherine@mympb.com', newPassword);
  await resetPassword('vrt@mympb.com', newPassword);
  
  console.log('\n✅ Done!');
  console.log(`\n📝 New password for both accounts: ${newPassword}`);
}

main().catch(console.error);

