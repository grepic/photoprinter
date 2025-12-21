import { Controller, Get, Query } from '@nestjs/common';
import { TemplatesService } from './templates.service';
import { TemplateCategory } from '@snapprint/shared';

@Controller('templates')
export class TemplatesController {
  constructor(private templatesService: TemplatesService) {}

  @Get()
  async findAll(@Query('category') category?: TemplateCategory) {
    return this.templatesService.findAll(category);
  }

  @Get('category/:category')
  async findByCategory(@Query('category') category: TemplateCategory) {
    return this.templatesService.findByCategory(category);
  }
}
