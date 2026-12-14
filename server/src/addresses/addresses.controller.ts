import { Body, Controller, Delete, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { addressSchema, updateAddressSchema } from '@snapprint/shared';
import { z } from 'zod';
import { ZodPipe } from '../common/zod-validation.pipe';
import { AccountGuard } from '../auth/guards/account.guard';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { AuthUser } from '../auth/auth-user';
import { AddressesService } from './addresses.service';

@Controller('addresses')
@UseGuards(JwtAuthGuard, AccountGuard)
export class AddressesController {
  constructor(private addressesService: AddressesService) {}

  @Post()
  create(@CurrentUser() user: AuthUser, @Body(new ZodPipe(addressSchema)) dto: z.infer<typeof addressSchema>) {
    return this.addressesService.create(user.sub, dto);
  }

  @Get()
  findAll(@CurrentUser() user: AuthUser) {
    return this.addressesService.findAll(user.sub);
  }

  @Get(':id')
  findOne(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.addressesService.findOne(id, user.sub);
  }

  @Patch(':id')
  update(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body(new ZodPipe(updateAddressSchema)) dto: z.infer<typeof updateAddressSchema>,
  ) {
    return this.addressesService.update(id, user.sub, dto);
  }

  @Delete(':id')
  async delete(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    await this.addressesService.delete(id, user.sub);
    return { ok: true };
  }
}
