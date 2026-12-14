import { Injectable, NotFoundException } from '@nestjs/common';
import type { Address } from '@prisma/client';
import type { ShippingSnapshot } from '@snapprint/shared';
import { addressSchema, updateAddressSchema } from '@snapprint/shared';
import { z } from 'zod';
import { PrismaService } from '../prisma/prisma.service';

type AddressInput = z.infer<typeof addressSchema>;
type AddressPatch = z.infer<typeof updateAddressSchema>;

export function shippingSnapshotOf(a: Address): ShippingSnapshot {
  return {
    recipientName: a.recipientName,
    line1: a.line1,
    line2: a.line2 ?? undefined,
    city: a.city,
    state: a.state,
    zip: a.zip,
    country: a.country,
    phone: a.phone,
  };
}

@Injectable()
export class AddressesService {
  constructor(private prisma: PrismaService) {}

  async create(userId: string, data: AddressInput) {
    return this.prisma.$transaction(async (tx) => {
      // The first address becomes the default one.
      const isDefault = data.isDefault || (await tx.address.count({ where: { userId } })) === 0;
      if (isDefault) await tx.address.updateMany({ where: { userId, isDefault: true }, data: { isDefault: false } });
      return tx.address.create({ data: { ...data, line2: data.line2 || null, isDefault, userId } });
    });
  }

  findAll(userId: string) {
    return this.prisma.address.findMany({
      where: { userId },
      orderBy: [{ isDefault: 'desc' }, { createdAt: 'desc' }],
    });
  }

  async findOne(id: string, userId: string) {
    const address = await this.prisma.address.findFirst({ where: { id, userId } });
    if (!address) throw new NotFoundException('Address not found');
    return address;
  }

  async update(id: string, userId: string, data: AddressPatch) {
    await this.findOne(id, userId);
    return this.prisma.$transaction(async (tx) => {
      if (data.isDefault) {
        await tx.address.updateMany({ where: { userId, isDefault: true }, data: { isDefault: false } });
      }
      return tx.address.update({
        where: { id },
        data: { ...data, ...(data.line2 !== undefined ? { line2: data.line2 || null } : {}) },
      });
    });
  }

  async delete(id: string, userId: string) {
    const address = await this.findOne(id, userId);
    await this.prisma.$transaction(async (tx) => {
      await tx.address.delete({ where: { id } });
      if (address.isDefault) {
        const next = await tx.address.findFirst({ where: { userId }, orderBy: { createdAt: 'desc' } });
        if (next) await tx.address.update({ where: { id: next.id }, data: { isDefault: true } });
      }
    });
  }
}
