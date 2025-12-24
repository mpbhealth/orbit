#!/usr/bin/env node
/**
 * Icon Generation Script for Orbit PWA
 * 
 * This script generates PNG icons from the SVG source files.
 * Run: node scripts/generate-icons.mjs
 * 
 * Prerequisites: npm install sharp
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const iconsDir = path.join(__dirname, '..', 'public', 'icons');

// Icon sizes needed for PWA
const sizes = [72, 96, 128, 144, 152, 192, 384, 512];

async function generateIcons() {
  try {
    // Dynamic import of sharp (must be installed)
    const sharp = (await import('sharp')).default;
    
    const svgBuffer = fs.readFileSync(path.join(iconsDir, 'icon.svg'));
    const maskableSvgBuffer = fs.readFileSync(path.join(iconsDir, 'icon-maskable.svg'));
    
    console.log('Generating PWA icons...');
    
    // Generate standard icons
    for (const size of sizes) {
      await sharp(svgBuffer)
        .resize(size, size)
        .png()
        .toFile(path.join(iconsDir, `icon-${size}.png`));
      console.log(`  ✓ icon-${size}.png`);
    }
    
    // Generate maskable icon
    await sharp(maskableSvgBuffer)
      .resize(512, 512)
      .png()
      .toFile(path.join(iconsDir, 'icon-maskable-512.png'));
    console.log('  ✓ icon-maskable-512.png');
    
    // Generate Apple touch icon (180x180)
    await sharp(svgBuffer)
      .resize(180, 180)
      .png()
      .toFile(path.join(iconsDir, 'apple-touch-icon.png'));
    console.log('  ✓ apple-touch-icon.png');
    
    // Generate shortcut icons
    const shortcuts = ['station', 'work', 'inbox'];
    for (const shortcut of shortcuts) {
      const shortcutSvg = fs.readFileSync(path.join(iconsDir, `shortcut-${shortcut}.svg`));
      await sharp(shortcutSvg)
        .resize(96, 96)
        .png()
        .toFile(path.join(iconsDir, `shortcut-${shortcut}.png`));
      console.log(`  ✓ shortcut-${shortcut}.png`);
    }
    
    // Generate favicon.ico (use 32x32 PNG as base)
    await sharp(svgBuffer)
      .resize(32, 32)
      .png()
      .toFile(path.join(__dirname, '..', 'public', 'favicon.png'));
    console.log('  ✓ favicon.png');
    
    console.log('\n✅ All icons generated successfully!');
    console.log('\nNote: Convert favicon.png to favicon.ico using an online tool or:');
    console.log('  npx png-to-ico public/favicon.png > public/favicon.ico');
    
  } catch (error) {
    if (error.code === 'ERR_MODULE_NOT_FOUND') {
      console.error('Error: sharp is not installed.');
      console.error('Run: npm install --save-dev sharp');
      console.error('\nAlternatively, use an online SVG to PNG converter for the icons in public/icons/');
    } else {
      console.error('Error generating icons:', error);
    }
    process.exit(1);
  }
}

generateIcons();




