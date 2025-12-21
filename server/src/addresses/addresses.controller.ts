import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  UseGuards,
} from '@nestjs/common';
import { AddressesService } from './addresses.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { addressSchema } from '@snapprint/shared';

@Controller('addresses')
@UseGuards(JwtAuthGuard)
export class AddressesController {
  constructor(private addressesService: AddressesService) {}

  @Post()
  async create(@CurrentUser() user: any, @Body() dto: any) {
    const validated = addressSchema.parse(dto);
    return this.addressesService.create(user.sub, validated);
  }

  @Get()
  async findAll(@CurrentUser() user: any) {
    return this.addressesService.findAll(user.sub);
  }

  @Get(':id')
  async findOne(@CurrentUser() user: any, @Param('id') id: string) {
    return this.addressesService.findOne(id, user.sub);
  }

  @Patch(':id')
  async update(
    @CurrentUser() user: any,
    @Param('id') id: string,
    @Body() dto: any
  ) {
    return this.addressesService.update(id, user.sub, dto);
  }

  @Delete(':id')
  async delete(@CurrentUser() user: any, @Param('id') id: string) {
    await this.addressesService.delete(id, user.sub);
    return { message: 'Address deleted' };
  }
}
