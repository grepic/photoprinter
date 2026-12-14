import { ConflictException, Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { createHash, randomUUID, timingSafeEqual } from 'crypto';
import * as bcrypt from 'bcrypt';
import type { User } from '@prisma/client';
import type { AuthResponse, AuthTokens, LoginRequest, SignupRequest } from '@snapprint/shared';
import type { Env } from '../config/env.validation';
import { isUniqueViolation } from '../common/prisma-errors';
import { UsersService, publicUser } from '../users/users.service';

export const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');
export const normaliseEmail = (email: string) => email.trim().toLowerCase();

// Compared against when the email is unknown, so both cases take the same time.
const DUMMY_HASH = bcrypt.hashSync(randomUUID(), 12);

@Injectable()
export class AuthService {
  constructor(
    private usersService: UsersService,
    private jwtService: JwtService,
    private config: ConfigService<Env, true>,
  ) {}

  async signup(dto: SignupRequest): Promise<AuthResponse> {
    const email = normaliseEmail(dto.email);
    const passwordHash = await bcrypt.hash(dto.password, 12);
    let user: User;
    try {
      user = await this.usersService.create({ email, passwordHash, name: dto.name.trim() });
    } catch (e) {
      if (isUniqueViolation(e)) throw new ConflictException('This email is already registered');
      throw e;
    }
    return { user: publicUser(user), tokens: await this.issueTokens(user) };
  }

  async login(dto: LoginRequest): Promise<AuthResponse> {
    const user = await this.usersService.findByEmail(normaliseEmail(dto.email));
    const ok = await bcrypt.compare(dto.password, user?.passwordHash ?? DUMMY_HASH);
    if (!user || !ok) throw new UnauthorizedException('Wrong email or password');
    return { user: publicUser(user), tokens: await this.issueTokens(user) };
  }

  /** Rotates the refresh token: the old one stops working. */
  async refreshTokens(userId: string, refreshToken: string): Promise<AuthTokens> {
    const user = await this.usersService.findById(userId);
    if (!user?.refreshTokenHash || !refreshToken) throw new UnauthorizedException('Session expired');
    const given = Buffer.from(hashToken(refreshToken), 'hex');
    const stored = Buffer.from(user.refreshTokenHash, 'hex');
    if (given.length !== stored.length || !timingSafeEqual(given, stored)) {
      throw new UnauthorizedException('Session expired');
    }
    return this.issueTokens(user);
  }

  async logout(userId: string) {
    await this.usersService.setRefreshTokenHash(userId, null);
  }

  private async issueTokens(user: User): Promise<AuthTokens> {
    const [accessToken, refreshToken] = await Promise.all([
      this.jwtService.signAsync(
        { sub: user.id, role: user.role },
        { secret: this.config.get('JWT_ACCESS_SECRET'), expiresIn: this.config.get('JWT_ACCESS_EXPIRY') },
      ),
      this.jwtService.signAsync(
        // jti makes every refresh token unique, so rotation always invalidates the previous one.
        { sub: user.id, jti: randomUUID() },
        { secret: this.config.get('JWT_REFRESH_SECRET'), expiresIn: this.config.get('JWT_REFRESH_EXPIRY') },
      ),
    ]);
    await this.usersService.setRefreshTokenHash(user.id, hashToken(refreshToken));
    return { accessToken, refreshToken };
  }
}
