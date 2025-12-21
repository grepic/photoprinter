import { Controller, Get, Patch, Body, UseGuards } from '@nestjs/common';
import { UsersService } from './users.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';

@Controller('users')
@UseGuards(JwtAuthGuard)
export class UsersController {
  constructor(private usersService: UsersService) {}

  @Get('me')
  async getProfile(@CurrentUser() user: any) {
    const profile = await this.usersService.findById(user.sub);
    const { passwordHash, refreshToken, ...result } = profile;
    return result;
  }

  @Patch('me')
  async updateProfile(
    @CurrentUser() user: any,
    @Body() dto: { name?: string; avatarUrl?: string }
  ) {
    const updated = await this.usersService.update(user.sub, dto);
    const { passwordHash, refreshToken, ...result } = updated;
    return result;
  }
}
