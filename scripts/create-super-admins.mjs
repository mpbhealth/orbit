#!/usr/bin/env node
/**
 * MPB Orbit - Super Admin Creation Script
 * 
 * This script creates the initial super admin accounts using Supabase Admin API.
 * Run with: node scripts/create-super-admins.mjs
 * 
 * Required environment variables:
 * - NEXT_PUBLIC_SUPABASE_URL
 * - SUPABASE_SERVICE_ROLE_KEY
 */

import { createClient } from '@supabase/supabase-js';

// Configuration - Super Admin Accounts
const SUPER_ADMINS = [
  {
    email: 'catherine@mympb.com',
    password: 'OrbitAdmin2024!',
    fullName: 'Catherine Okubo',
  },
  {
    email: 'vrt@mympb.com',
    password: 'OrbitAdmin2024!',
    fullName: 'Vinnie R Tannous',
  },
];

// Get environment variables
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseServiceKey) {
  console.error('❌ Missing required environment variables:');
  if (!supabaseUrl) console.error('   - NEXT_PUBLIC_SUPABASE_URL');
  if (!supabaseServiceKey) console.error('   - SUPABASE_SERVICE_ROLE_KEY');
  console.error('\nMake sure you have a .env.local file with these values.');
  process.exit(1);
}

// Create Supabase admin client
const supabase = createClient(supabaseUrl, supabaseServiceKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false,
  },
});

/**
 * Create a super admin user
 * @param {Object} admin - Admin details
 * @returns {Promise<{success: boolean, userId?: string, error?: string}>}
 */
async function createSuperAdmin(admin) {
  console.log(`\n📧 Creating super admin: ${admin.email}`);
  
  try {
    // Step 1: Create the user in auth.users
    const { data: authData, error: authError } = await supabase.auth.admin.createUser({
      email: admin.email,
      password: admin.password,
      email_confirm: true, // Skip email verification
      user_metadata: {
        full_name: admin.fullName,
      },
    });

    if (authError) {
      // Check if user already exists
      if (authError.message?.includes('already been registered')) {
        console.log(`   ⚠️  User already exists, updating super admin status...`);
        
        // Get existing user
        const { data: users } = await supabase.auth.admin.listUsers();
        const existingUser = users?.users?.find(u => u.email === admin.email);
        
        if (existingUser) {
          // Update profile to set super admin
          const { error: updateError } = await supabase
            .from('profiles')
            .update({ 
              is_super_admin: true,
              full_name: admin.fullName 
            })
            .eq('id', existingUser.id);
          
          if (updateError) {
            return { success: false, error: `Failed to update profile: ${updateError.message}` };
          }
          
          console.log(`   ✅ Updated ${admin.fullName} as super admin`);
          return { success: true, userId: existingUser.id };
        }
      }
      
      return { success: false, error: authError.message };
    }

    const userId = authData.user.id;
    console.log(`   ✅ User created with ID: ${userId}`);

    // Step 2: Update the profile to set super admin flag
    // Note: Profile is auto-created by trigger, just need to update is_super_admin
    const { error: profileError } = await supabase
      .from('profiles')
      .update({ 
        is_super_admin: true,
        full_name: admin.fullName 
      })
      .eq('id', userId);

    if (profileError) {
      console.log(`   ⚠️  Profile update error (may need migration): ${profileError.message}`);
      // Try inserting if update fails (profile might not exist yet)
      const { error: insertError } = await supabase
        .from('profiles')
        .upsert({ 
          id: userId,
          is_super_admin: true,
          full_name: admin.fullName 
        });
      
      if (insertError) {
        return { success: false, error: `Profile error: ${insertError.message}` };
      }
    }

    console.log(`   ✅ Set as super admin`);
    return { success: true, userId };
    
  } catch (error) {
    return { success: false, error: error.message };
  }
}

/**
 * Main execution
 */
async function main() {
  console.log('🚀 MPB Orbit - Super Admin Creation Script');
  console.log('==========================================');
  console.log(`📡 Supabase URL: ${supabaseUrl}`);
  
  let successCount = 0;
  let failCount = 0;

  for (const admin of SUPER_ADMINS) {
    const result = await createSuperAdmin(admin);
    
    if (result.success) {
      successCount++;
    } else {
      failCount++;
      console.error(`   ❌ Failed: ${result.error}`);
    }
  }

  console.log('\n==========================================');
  console.log(`📊 Results: ${successCount} created, ${failCount} failed`);
  
  if (successCount > 0) {
    console.log('\n🔐 Login credentials:');
    console.log('   Password for all accounts: OrbitAdmin2024!');
    console.log('   ⚠️  Users should change their password on first login!');
  }
  
  if (failCount > 0) {
    console.log('\n⚠️  Some accounts failed. You may need to:');
    console.log('   1. Run the migration first: supabase db push');
    console.log('   2. Check if accounts already exist');
    process.exit(1);
  }
  
  console.log('\n✅ Done!');
}

main().catch(console.error);

