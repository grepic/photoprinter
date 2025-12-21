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
import { DesignsService } from './designs.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { createDesignSchema } from '@snapprint/shared';

@Controller('designs')
@UseGuards(JwtAuthGuard)
export class DesignsController {
  constructor(private designsService: DesignsService) {}

  @Post()
  async create(@CurrentUser() user: any, @Body() dto: any) {
    const validated = createDesignSchema.parse(dto);
    return this.designsService.create(user.sub, validated);
  }

  @Get()
  async findAll(@CurrentUser() user: any) {
    return this.designsService.findAll(user.sub);
  }

  @Get(':id')
  async findOne(@CurrentUser() user: any, @Param('id') id: string) {
    return this.designsService.findOne(id, user.sub);
  }

  @Patch(':id')
  async update(
    @CurrentUser() user: any,
    @Param('id') id: string,
    @Body() dto: any
  ) {
    return this.designsService.update(id, user.sub, dto.editorState);
  }

  @Delete(':id')
  async delete(@CurrentUser() user: any, @Param('id') id: string) {
    await this.designsService.delete(id, user.sub);
    return { message: 'Design deleted' };
  }
}
