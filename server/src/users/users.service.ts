import { Injectable, NotFoundException } from '@nestjs/common';
import type { User as DbUser } from '@prisma/client';
import type { User } from '@snapprint/shared';
import { PrismaService } from '../prisma/prisma.service';

/** The user without secrets, as returned by the API. */
export function publicUser(u: DbUser): User & { role: string } {
  return {
    id: u.id,
    email: u.email,
    isGuest: u.role === 'guest',
    name: u.name,
    avatarUrl: u.avatarUrl ?? undefined,
    role: u.role,
    createdAt: u.createdAt,
    updatedAt: u.updatedAt,
  };
}

@Injectable()
export class UsersService {
  constructor(private prisma: PrismaService) {}

  create(data: { email: string; passwordHash: string; name: string }) {
    return this.prisma.user.create({ data });
  }

  createGuest() {
    return this.prisma.user.create({ data: { role: 'guest', name: '' } });
  }

  findById(id: string) {
    return this.prisma.user.findUnique({ where: { id } });
  }

  findByEmail(email: string) {
    return this.prisma.user.findUnique({ where: { email } });
  }

  async setRefreshTokenHash(userId: string, refreshTokenHash: string | null) {
    await this.prisma.user.update({ where: { id: userId }, data: { refreshTokenHash } });
  }

  async getProfile(userId: string) {
    const user = await this.findById(userId);
    if (!user) throw new NotFoundException('User not found');
    return publicUser(user);
  }

  async updateProfile(userId: string, data: { name?: string }) {
    return publicUser(await this.prisma.user.update({ where: { id: userId }, data }));
  }
}
