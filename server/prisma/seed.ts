import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Seeding database...');

  // Create demo templates
  const templates = [
    {
      name: 'Christmas Frame',
      category: 'christmas',
      overlayAssetKey: 'templates/christmas-frame.png',
      thumbnailKey: 'templates/thumbs/christmas-frame.jpg',
    },
    {
      name: 'Valentine Hearts',
      category: 'valentine',
      overlayAssetKey: 'templates/valentine-hearts.png',
      thumbnailKey: 'templates/thumbs/valentine-hearts.jpg',
    },
    {
      name: 'Travel Passport',
      category: 'travel',
      overlayAssetKey: 'templates/travel-passport.png',
      thumbnailKey: 'templates/thumbs/travel-passport.jpg',
    },
    {
      name: 'Baby Footprints',
      category: 'baby',
      overlayAssetKey: 'templates/baby-footprints.png',
      thumbnailKey: 'templates/thumbs/baby-footprints.jpg',
    },
    {
      name: 'Birthday Balloons',
      category: 'birthday',
      overlayAssetKey: 'templates/birthday-balloons.png',
      thumbnailKey: 'templates/thumbs/birthday-balloons.jpg',
    },
  ];

  for (const template of templates) {
    await prisma.template.upsert({
      where: { id: template.name.toLowerCase().replace(/\s+/g, '-') },
      update: template,
      create: template,
    });
  }

  console.log(`✅ Created ${templates.length} templates`);

  // Create demo products
  const printProduct = await prisma.productCatalogItem.upsert({
    where: { id: 'print-product-1' },
    update: {},
    create: {
      provider: 'printify',
      providerProductId: '5d39689d553149001728e6e4',
      title: 'Photo Print',
      description: 'High-quality photo print on premium paper',
      type: 'print',
      isActive: true,
    },
  });

  // Create variants for photo prints
  const printVariants = [
    { size: '4x6', priceCents: 499, providerVariantId: '12345' },
    { size: '5x7', priceCents: 799, providerVariantId: '12346' },
    { size: '8x10', priceCents: 1299, providerVariantId: '12347' },
  ];

  for (const variant of printVariants) {
    await prisma.productVariant.upsert({
      where: { id: `variant-print-${variant.size}` },
      update: {},
      create: {
        catalogItemId: printProduct.id,
        providerVariantId: variant.providerVariantId,
        title: `${variant.size} Photo Print`,
        size: variant.size,
        priceCents: variant.priceCents,
        metadataJson: JSON.stringify({
          width: parseInt(variant.size.split('x')[0]),
          height: parseInt(variant.size.split('x')[1]),
          unit: 'inches',
          paperType: 'premium',
          finish: 'glossy',
        }),
        isActive: true,
      },
    });
  }

  console.log(`✅ Created photo print product with ${printVariants.length} variants`);

  // Create poster product
  const posterProduct = await prisma.productCatalogItem.upsert({
    where: { id: 'poster-product-1' },
    update: {},
    create: {
      provider: 'printify',
      providerProductId: '5d39689d553149001728e6e5',
      title: 'Poster',
      description: 'Large format poster print',
      type: 'poster',
      isActive: true,
    },
  });

  const posterVariants = [
    { size: '12x18', priceCents: 1999, providerVariantId: '12348' },
    { size: '16x20', priceCents: 2499, providerVariantId: '12349' },
    { size: '24x36', priceCents: 3999, providerVariantId: '12350' },
  ];

  for (const variant of posterVariants) {
    await prisma.productVariant.upsert({
      where: { id: `variant-poster-${variant.size}` },
      update: {},
      create: {
        catalogItemId: posterProduct.id,
        providerVariantId: variant.providerVariantId,
        title: `${variant.size} Poster`,
        size: variant.size,
        priceCents: variant.priceCents,
        metadataJson: JSON.stringify({
          width: parseInt(variant.size.split('x')[0]),
          height: parseInt(variant.size.split('x')[1]),
          unit: 'inches',
          paperType: 'premium',
          finish: 'matte',
        }),
        isActive: true,
      },
    });
  }

  console.log(`✅ Created poster product with ${posterVariants.length} variants`);

  // Create canvas product
  const canvasProduct = await prisma.productCatalogItem.upsert({
    where: { id: 'canvas-product-1' },
    update: {},
    create: {
      provider: 'printify',
      providerProductId: '5d39689d553149001728e6e6',
      title: 'Canvas Print',
      description: 'Gallery-wrapped canvas print',
      type: 'canvas',
      isActive: true,
    },
  });

  const canvasVariants = [
    { size: '8x10', priceCents: 2999, providerVariantId: '12351' },
    { size: '16x20', priceCents: 4999, providerVariantId: '12352' },
    { size: '24x36', priceCents: 7999, providerVariantId: '12353' },
  ];

  for (const variant of canvasVariants) {
    await prisma.productVariant.upsert({
      where: { id: `variant-canvas-${variant.size}` },
      update: {},
      create: {
        catalogItemId: canvasProduct.id,
        providerVariantId: variant.providerVariantId,
        title: `${variant.size} Canvas Print`,
        size: variant.size,
        priceCents: variant.priceCents,
        metadataJson: JSON.stringify({
          width: parseInt(variant.size.split('x')[0]),
          height: parseInt(variant.size.split('x')[1]),
          unit: 'inches',
          finish: 'wrapped',
        }),
        isActive: true,
      },
    });
  }

  console.log(`✅ Created canvas product with ${canvasVariants.length} variants`);

  // Create calendar product
  const calendarProduct = await prisma.productCatalogItem.upsert({
    where: { id: 'calendar-product-1' },
    update: {},
    create: {
      provider: 'printify',
      providerProductId: '5d39689d553149001728e6e7',
      title: 'Wall Calendar',
      description: '12-month wall calendar with your photos',
      type: 'calendar',
      isActive: true,
    },
  });

  await prisma.productVariant.upsert({
    where: { id: 'variant-calendar-8.5x11' },
    update: {},
    create: {
      catalogItemId: calendarProduct.id,
      providerVariantId: '12354',
      title: '8.5x11 Wall Calendar',
      size: '8.5x11',
      priceCents: 2499,
      metadataJson: JSON.stringify({
        width: 8.5,
        height: 11,
        unit: 'inches',
        months: 12,
      }),
      isActive: true,
    },
  });

  console.log('✅ Created calendar product');

  console.log('✅ Seeding completed!');
}

main()
  .catch((e) => {
    console.error('❌ Seeding failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
