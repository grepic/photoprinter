import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { createDesignSchema, designPreviewSchema, updateDesignSchema } from '@snapprint/shared';
import { z } from 'zod';
import { ZodPipe } from '../common/zod-validation.pipe';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { AuthUser } from '../auth/auth-user';
import { DesignsService } from './designs.service';

@Controller('designs')
@UseGuards(JwtAuthGuard)
export class DesignsController {
  constructor(private designsService: DesignsService) {}

  @Throttle({ default: { limit: 90, ttl: 60_000 } })
  @HttpCode(200)
  @Post('preview')
  preview(
    @CurrentUser() user: AuthUser,
    @Body(new ZodPipe(designPreviewSchema)) dto: z.infer<typeof designPreviewSchema>,
  ) {
    return this.designsService.preview(user.sub, dto.editorState, dto.productVariantId);
  }

  @Post()
  create(@CurrentUser() user: AuthUser, @Body(new ZodPipe(createDesignSchema)) dto: z.infer<typeof createDesignSchema>) {
    return this.designsService.create(user.sub, dto.editorState);
  }

  @Get()
  findAll(@CurrentUser() user: AuthUser) {
    return this.designsService.findAll(user.sub);
  }

  @Get(':id')
  findOne(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.designsService.findOne(id, user.sub);
  }

  @Patch(':id')
  update(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body(new ZodPipe(updateDesignSchema)) dto: z.infer<typeof updateDesignSchema>,
  ) {
    return this.designsService.update(id, user.sub, dto.editorState);
  }

  @Delete(':id')
  async delete(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    await this.designsService.delete(id, user.sub);
    return { ok: true };
  }
}
