/**
 * Idempotent seed: built-in frames and stickers (uploaded to the configured
 * storage), the product catalog of the mock print provider, and optionally an
 * admin account (ADMIN_EMAIL + ADMIN_PASSWORD).
 *
 * Real Printify products are imported with `npm run printify:import`.
 */
import { config } from 'dotenv';
import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { BUILTIN_FRAMES, BUILTIN_STICKERS, createStorage, rasteriseAsset } from '@snapprint/core';
import type { ProductVariantMetadata } from '@snapprint/shared';

// Works from server/ and from the repo root.
config();
config({ path: '../.env' });

const prisma = new PrismaClient();

interface SeedVariant {
  size: string;
  width: number; // inches
  height: number;
  priceCents: number;
}

interface SeedProduct {
  id: string;
  type: 'print' | 'poster' | 'canvas' | 'calendar';
  title: string;
  description: string;
  variants: SeedVariant[];
  extra?: Partial<ProductVariantMetadata>;
}

const MOCK_PRODUCTS: SeedProduct[] = [
  {
    id: 'mock-photo-print',
    type: 'print',
    title: 'Photo Print',
    description: 'Lustre photo paper',
    variants: [
      { size: '4x6', width: 4, height: 6, priceCents: 199 },
      { size: '5x7', width: 5, height: 7, priceCents: 399 },
      { size: '8x10', width: 8, height: 10, priceCents: 899 },
    ],
    extra: { paperType: 'lustre' },
  },
  {
    id: 'mock-poster',
    type: 'poster',
    title: 'Poster',
    description: 'Matte poster paper',
    variants: [
      { size: '12x18', width: 12, height: 18, priceCents: 1999 },
      { size: '18x24', width: 18, height: 24, priceCents: 2999 },
      { size: '24x36', width: 24, height: 36, priceCents: 3999 },
    ],
    extra: { finish: 'matte' },
  },
  {
    id: 'mock-canvas',
    type: 'canvas',
    title: 'Canvas',
    description: 'Gallery-wrapped canvas, 1.25" frame',
    variants: [
      { size: '8x10', width: 8, height: 10, priceCents: 3999 },
      { size: '12x16', width: 12, height: 16, priceCents: 5999 },
      { size: '16x20', width: 16, height: 20, priceCents: 7999 },
    ],
  },
  {
    id: 'mock-wall-calendar',
    type: 'calendar',
    title: 'Wall Calendar',
    description: '12 months plus a cover, one photo per month',
    variants: [{ size: '11x8.5', width: 11, height: 8.5, priceCents: 2499 }],
  },
];

async function seedTemplates() {
  const storage = createStorage(process.env);
  const assets = [...BUILTIN_FRAMES, ...BUILTIN_STICKERS];
  for (const [index, asset] of assets.entries()) {
    const overlayAssetKey = `templates/${asset.id}.png`;
    const thumbnailKey = `templates/${asset.id}-thumb.png`;
    if (!(await storage.exists(overlayAssetKey)) || !(await storage.exists(thumbnailKey))) {
      const { png, thumbnail } = await rasteriseAsset(asset);
      await storage.put(overlayAssetKey, png, 'image/png');
      await storage.put(thumbnailKey, thumbnail, 'image/png');
    }
    await prisma.template.upsert({
      where: { id: asset.id },
      create: { id: asset.id, name: asset.name, category: asset.category, overlayAssetKey, thumbnailKey, sortOrder: index },
      update: { name: asset.name, category: asset.category, overlayAssetKey, thumbnailKey, sortOrder: index },
    });
  }
  console.log(`Templates: ${assets.length} frames and stickers`);
}

async function seedMockCatalog() {
  for (const p of MOCK_PRODUCTS) {
    const item = await prisma.productCatalogItem.upsert({
      where: { provider_providerProductId: { provider: 'mock', providerProductId: p.id } },
      create: { provider: 'mock', providerProductId: p.id, title: p.title, description: p.description, type: p.type },
      update: { title: p.title, description: p.description, type: p.type, isActive: true },
    });
    for (const v of p.variants) {
      const metadata: ProductVariantMetadata = { width: v.width, height: v.height, unit: 'in', ...p.extra };
      const providerVariantId = `${p.id}-${v.size}`;
      await prisma.productVariant.upsert({
        where: { catalogItemId_providerVariantId: { catalogItemId: item.id, providerVariantId } },
        create: {
          catalogItemId: item.id,
          providerVariantId,
          title: `${p.title} ${v.size}"`,
          size: v.size,
          priceCents: v.priceCents,
          metadataJson: JSON.stringify(metadata),
        },
        update: { priceCents: v.priceCents, metadataJson: JSON.stringify(metadata), isActive: true },
      });
    }
  }
  console.log(`Mock catalog: ${MOCK_PRODUCTS.length} products`);
}

async function seedAdmin() {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !password) return;
  if (password.length < 12) throw new Error('ADMIN_PASSWORD must have at least 12 characters');
  await prisma.user.upsert({
    where: { email },
    create: { email, name: 'Admin', role: 'admin', passwordHash: await bcrypt.hash(password, 12) },
    update: { role: 'admin' },
  });
  console.log(`Admin account: ${email}`);
}

async function main() {
  await seedTemplates();
  await seedMockCatalog();
  await seedAdmin();
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
