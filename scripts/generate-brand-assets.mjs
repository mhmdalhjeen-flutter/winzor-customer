/**
 * Regenerates public brand icons and social preview images from the canonical logo source.
 * Run: node scripts/generate-brand-assets.mjs
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const sourceLogo = path.join(root, 'src/assets/logo/win-goldenstore-logo.png');
const brandDir = path.join(root, 'public/brand');
const publicDir = path.join(root, 'public');

const LOGO_SIZES = [64, 128, 192, 256, 384, 512];
const MASKABLE_SIZES = [192, 512];
const OG_WIDTH = 1200;
const OG_HEIGHT = 630;
const OG_BG = '#0d0d12';

async function ensureDir(dir) {
  await fs.mkdir(dir, { recursive: true });
}

async function resizeLogo(size, outPath, { maskable = false } = {}) {
  const canvas = sharp({
    create: {
      width: size,
      height: size,
      channels: 4,
      background: maskable ? OG_BG : { r: 0, g: 0, b: 0, alpha: 0 },
    },
  });

  const inset = maskable ? Math.round(size * 0.12) : 0;
  const inner = size - inset * 2;

  const logo = await sharp(sourceLogo)
    .resize(inner, inner, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toBuffer();

  await canvas
    .composite([{ input: logo, gravity: 'centre' }])
    .webp({ quality: 90, effort: 6 })
    .toFile(outPath);
}

async function resizeLogoPng(size, outPath) {
  await sharp(sourceLogo)
    .resize(size, size, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toFile(outPath);
}

/** Rounded-corner favicon from logo-512.webp — square canvas, rounded white plate + logo. */
async function roundedFaviconPng(logoWebpPath, size) {
  const radius = Math.max(2, Math.round(size * 0.18));
  const inset = Math.max(1, Math.round(size * 0.08));
  const inner = size - inset * 2;

  const logo = await sharp(logoWebpPath)
    .resize(inner, inner, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toBuffer();

  const plate = Buffer.from(
    `<svg width="${size}" height="${size}"><rect width="${size}" height="${size}" rx="${radius}" ry="${radius}" fill="white"/></svg>`,
  );

  return sharp({
    create: {
      width: size,
      height: size,
      channels: 4,
      background: { r: 255, g: 255, b: 255, alpha: 255 },
    },
  })
    .composite([{ input: plate }, { input: logo, gravity: 'centre' }])
    .png()
    .toBuffer();
}

async function writeFavicon() {
  const logoWebpPath = path.join(brandDir, 'logo-512.webp');
  const faviconSizes = [
    { size: 16, out: 'favicon-16x16.png' },
    { size: 32, out: 'favicon-32x32.png' },
    { size: 48, out: 'favicon-48x48.png' },
    { size: 180, out: 'apple-touch-icon.png' },
  ];

  for (const { size, out } of faviconSizes) {
    const png = await roundedFaviconPng(logoWebpPath, size);
    await fs.writeFile(path.join(publicDir, out), png);
  }

  const favicon32 = await fs.readFile(path.join(publicDir, 'favicon-32x32.png'));
  await fs.writeFile(path.join(brandDir, 'favicon.png'), favicon32);

  // Optional legacy path — copy validated 32px PNG (browsers accept PNG at /favicon.ico on many hosts).
  await fs.writeFile(path.join(publicDir, 'favicon.ico'), favicon32);
  await fs.writeFile(path.join(brandDir, 'favicon.ico'), favicon32);
}

async function writeOgImages() {
  const logoSize = 420;
  const logo = await sharp(sourceLogo)
    .resize(logoSize, logoSize, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toBuffer();

  const ogBase = sharp({
    create: {
      width: OG_WIDTH,
      height: OG_HEIGHT,
      channels: 3,
      background: OG_BG,
    },
  }).composite([
    { input: logo, gravity: 'centre' },
  ]);

  await ogBase.clone().webp({ quality: 88 }).toFile(path.join(publicDir, 'og-image.webp'));
  await ogBase.clone().png({ compressionLevel: 9 }).toFile(path.join(publicDir, 'og-image.png'));
  await ogBase.clone().jpeg({ quality: 90, mozjpeg: true }).toFile(path.join(publicDir, 'og-image.jpg'));

  const shareSize = 512;
  const shareLogo = await sharp(sourceLogo)
    .resize(Math.round(shareSize * 0.82), Math.round(shareSize * 0.82), {
      fit: 'contain',
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    })
    .png()
    .toBuffer();

  await sharp({
    create: {
      width: shareSize,
      height: shareSize,
      channels: 3,
      background: OG_BG,
    },
  })
    .composite([{ input: shareLogo, gravity: 'centre' }])
    .webp({ quality: 90 })
    .toFile(path.join(brandDir, 'og-share.webp'));
}

async function main() {
  await ensureDir(brandDir);

  for (const size of LOGO_SIZES) {
    await resizeLogo(size, path.join(brandDir, `logo-${size}.webp`));
  }

  await resizeLogoPng(64, path.join(brandDir, 'logo-64.png'));

  for (const size of MASKABLE_SIZES) {
    await resizeLogo(size, path.join(brandDir, `logo-${size}-maskable.webp`), { maskable: true });
  }

  await writeFavicon();
  await writeOgImages();

  console.log('Brand assets generated from:', sourceLogo);
  console.log('  WebP logos:', LOGO_SIZES.map((s) => `logo-${s}.webp`).join(', '));
  console.log('  Maskable:', MASKABLE_SIZES.map((s) => `logo-${s}-maskable.webp`).join(', '));
  console.log('  PNG: logo-64.png');
  console.log('  Favicon PNG: favicon-16x16.png, favicon-32x32.png, favicon-48x48.png, apple-touch-icon.png');
  console.log('  Legacy: favicon.ico (32px PNG copy), brand/favicon.png');
  console.log('  Social: og-image.jpg, og-image.webp, og-image.png, og-share.webp');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
