#!/usr/bin/env node
/**
 * MPB Orbit - Run Migration via Supabase API
 * 
 * This script runs the super admin migration using Supabase's service role.
 * Run with: node scripts/run-migration.mjs
 */

import { createClient } from '@supabase/supabase-js';
import { readFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));

// Get environment variables
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseServiceKey) {
  console.error('❌ Missing required environment variables');
  process.exit(1);
}

// Create Supabase admin client
const supabase = createClient(supabaseUrl, supabaseServiceKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false,
  },
});

async function main() {
  console.log('🚀 Running Super Admin Migration...');
  
  // We can't run raw SQL via the regular Supabase client
  // So let's just add the column via REST if it doesn't exist
  
  // First, try to select from profiles with is_super_admin
  const { data, error } = await supabase
    .from('profiles')
    .select('is_super_admin')
    .limit(1);
  
  if (error && error.message.includes('is_super_admin')) {
    console.log('⚠️  The is_super_admin column does not exist yet.');
    console.log('');
    console.log('Please run this SQL in the Supabase SQL Editor:');
    console.log('https://supabase.com/dashboard/project/mezijarhetclovsamhoa/sql/new');
    console.log('');
    console.log('Copy and paste the contents of:');
    console.log('  supabase/migrations/00019_super_admin.sql');
    console.log('');
    console.log('Or run: supabase db push (requires database password)');
    process.exit(1);
  } else {
    console.log('✅ Column is_super_admin exists!');
  }
  
  // Now update the super admins
  console.log('');
  console.log('📧 Setting super admin status for accounts...');
  
  const admins = [
    { email: 'catherine@mympb.com', fullName: 'Catherine Okubo' },
    { email: 'vrt@mympb.com', fullName: 'Vinnie R Tannous' },
  ];
  
  for (const admin of admins) {
    // Get user by email
    const { data: users } = await supabase.auth.admin.listUsers();
    const user = users?.users?.find(u => u.email === admin.email);
    
    if (user) {
      const { error: updateError } = await supabase
        .from('profiles')
        .update({ is_super_admin: true, full_name: admin.fullName })
        .eq('id', user.id);
      
      if (updateError) {
        console.log(`   ❌ ${admin.email}: ${updateError.message}`);
      } else {
        console.log(`   ✅ ${admin.email} set as super admin`);
      }
    } else {
      console.log(`   ⚠️  ${admin.email} not found`);
    }
  }
  
  console.log('');
  console.log('✅ Done!');
}

main().catch(console.error);

