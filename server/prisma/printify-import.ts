/**
 * Imports real Printify products into the catalog (read-only calls to Printify).
 *
 *   npm run printify:import -- --search poster    list matching blueprints and their print providers
 *   npm run printify:import                       import the products in prisma/printify-products.json
 *
 * Printify's catalog has no retail prices: every variant to sell needs its
 * price in printify-products.json. Variants without a price are skipped.
 */
import { config } from 'dotenv';
import { readFileSync } from 'fs';
import * as path from 'path';
import { PrismaClient } from '@prisma/client';
import { PrintifyProvider } from '@snapprint/core';
import type { ProductVariantMetadata, ProviderPlaceholder } from '@snapprint/shared';

config();
config({ path: '../.env' });

interface ProductConfig {
  type: 'print' | 'poster' | 'canvas' | 'calendar';
  title: string;
  description?: string;
  blueprintId: number;
  printProviderId: number;
  /** Printify variant id -> price in cents the customer pays. */
  prices: Record<string, number>;
  /** Calendars: true when the provider prints the dates itself and wants photos only. */
  printsCalendarGrid?: boolean;
}

function provider() {
  const apiToken = process.env.PRINTIFY_API_TOKEN;
  const shopId = process.env.PRINTIFY_SHOP_ID;
  if (!apiToken || !shopId) throw new Error('Set PRINTIFY_API_TOKEN and PRINTIFY_SHOP_ID in .env');
  return new PrintifyProvider({ apiToken, shopId, sendToProduction: false });
}

async function search(term: string) {
  const printify = provider();
  const blueprints = await printify.listCatalog();
  const hits = blueprints.filter((b) => b.title.toLowerCase().includes(term.toLowerCase())).slice(0, 15);
  for (const b of hits) {
    const providers = await printify.listPrintProviders(Number(b.id));
    console.log(`${b.id}  ${b.title}`);
    for (const p of providers) console.log(`      print provider ${p.id}  ${p.title}`);
  }
  if (!hits.length) console.log('No blueprint matches.');
}

async function importProducts() {
  const file = path.join(__dirname, 'printify-products.json');
  const products: ProductConfig[] = JSON.parse(readFileSync(file, 'utf8'));
  const printify = provider();
  const prisma = new PrismaClient();
  try {
    for (const p of products) {
      const variants = await printify.listVariants(p.blueprintId, p.printProviderId);
      const item = await prisma.productCatalogItem.upsert({
        where: {
          provider_providerProductId: { provider: 'printify', providerProductId: `${p.blueprintId}-${p.printProviderId}` },
        },
        create: {
          provider: 'printify',
          providerProductId: `${p.blueprintId}-${p.printProviderId}`,
          title: p.title,
          description: p.description,
          type: p.type,
        },
        update: { title: p.title, description: p.description, type: p.type, isActive: true },
      });
      let imported = 0;
      for (const v of variants) {
        const priceCents = p.prices[String(v.id)];
        if (!priceCents) continue;
        const placeholders: ProviderPlaceholder[] = (v.placeholders ?? []).map(
          (ph: { position: string; width: number; height: number }) => ({
            position: ph.position,
            width: ph.width,
            height: ph.height,
          }),
        );
        const metadata: ProductVariantMetadata = {
          blueprintId: p.blueprintId,
          printProviderId: p.printProviderId,
          placeholders,
          printsCalendarGrid: p.printsCalendarGrid,
          options: v.options,
        };
        const size = String(v.options?.size ?? v.title);
        await prisma.productVariant.upsert({
          where: { catalogItemId_providerVariantId: { catalogItemId: item.id, providerVariantId: String(v.id) } },
          create: {
            catalogItemId: item.id,
            providerVariantId: String(v.id),
            title: v.title,
            size,
            priceCents,
            metadataJson: JSON.stringify(metadata),
          },
          update: { title: v.title, size, priceCents, metadataJson: JSON.stringify(metadata), isActive: true },
        });
        imported++;
      }
      console.log(`${p.title}: ${imported} of ${variants.length} variants imported`);
    }
  } finally {
    await prisma.$disconnect();
  }
}

const i = process.argv.indexOf('--search');
(i >= 0 ? search(process.argv[i + 1] ?? '') : importProducts()).catch((e) => {
  console.error(e.message ?? e);
  process.exitCode = 1;
});
