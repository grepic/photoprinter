import { Body, Controller, Get, Patch, UseGuards } from '@nestjs/common';
import { updateProfileSchema } from '@snapprint/shared';
import { z } from 'zod';
import { ZodPipe } from '../common/zod-validation.pipe';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { AuthUser } from '../auth/auth-user';
import { UsersService } from './users.service';

@Controller('users')
@UseGuards(JwtAuthGuard)
export class UsersController {
  constructor(private usersService: UsersService) {}

  @Get('me')
  me(@CurrentUser() user: AuthUser) {
    return this.usersService.getProfile(user.sub);
  }

  @Patch('me')
  update(@CurrentUser() user: AuthUser, @Body(new ZodPipe(updateProfileSchema)) dto: z.infer<typeof updateProfileSchema>) {
    return this.usersService.updateProfile(user.sub, dto);
  }
}
