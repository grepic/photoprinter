import { Test, TestingModule } from '@nestjs/testing';
import { OrdersService } from './orders.service';
import { PrismaService } from '../prisma/prisma.service';
import { ProductsService } from '../products/products.service';
import { AddressesService } from '../addresses/addresses.service';
import { DesignsService } from '../designs/designs.service';
import { PrintifyProvider } from '../providers/printify.provider';

describe('OrdersService', () => {
  let service: OrdersService;
  let prisma: PrismaService;

  const mockAddress = {
    id: '1',
    userId: 'user1',
    recipientName: 'Test User',
    line1: '123 Test St',
    line2: null,
    city: 'Test City',
    state: 'TS',
    zip: '12345',
    country: 'US',
    phone: '+1234567890',
    isDefault: true,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  const mockVariant = {
    id: '1',
    catalogItemId: 'cat1',
    providerVariantId: 'pv1',
    title: '4x6 Print',
    size: '4x6',
    priceCents: 499,
    metadata: { width: 4, height: 6 },
    metadataJson: JSON.stringify({ width: 4, height: 6 }),
    isActive: true,
    createdAt: new Date(),
    updatedAt: new Date(),
    catalogItem: {
      id: 'cat1',
      provider: 'printify',
      providerProductId: 'pp1',
      title: 'Photo Print',
      description: 'Standard photo print',
      type: 'print',
      thumbnailKey: null,
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        OrdersService,
        {
          provide: PrismaService,
          useValue: {
            order: {
              create: jest.fn(),
              findMany: jest.fn(),
              findFirst: jest.fn(),
              update: jest.fn(),
            },
            orderEvent: {
              create: jest.fn(),
            },
          },
        },
        {
          provide: ProductsService,
          useValue: {
            findVariant: jest.fn(),
          },
        },
        {
          provide: AddressesService,
          useValue: {
            findOne: jest.fn(),
          },
        },
        {
          provide: DesignsService,
          useValue: {
            findOne: jest.fn(),
          },
        },
        {
          provide: PrintifyProvider,
          useValue: {
            getShippingRates: jest.fn(),
          },
        },
      ],
    }).compile();

    service = module.get<OrdersService>(OrdersService);
    prisma = module.get<PrismaService>(PrismaService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('estimateShipping', () => {
    it('should calculate shipping estimate correctly', async () => {
      const addressesService = Test.createTestingModule({}).get(AddressesService);
      const productsService = Test.createTestingModule({}).get(ProductsService);
      const printifyProvider = Test.createTestingModule({}).get(PrintifyProvider);

      jest.spyOn(addressesService, 'findOne').mockResolvedValue(mockAddress);
      jest.spyOn(productsService, 'findVariant').mockResolvedValue(mockVariant as any);
      jest.spyOn(printifyProvider, 'getShippingRates').mockResolvedValue({
        standard: 595,
        estimatedDays: 7,
      });

      const dto = {
        addressId: '1',
        items: [{ productVariantId: '1', quantity: 1 }],
      };

      const result = await service.estimateShipping('user1', dto);

      expect(result.shippingCents).toBe(595);
      expect(result.taxCents).toBeGreaterThan(0);
      expect(result.estimatedDays).toBe(7);
    });
  });
});
