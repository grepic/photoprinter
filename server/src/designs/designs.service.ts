import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateDesignRequest, EditorState } from '@snapprint/shared';

@Injectable()
export class DesignsService {
  constructor(private prisma: PrismaService) {}

  async create(userId: string, data: CreateDesignRequest) {
    return this.prisma.design.create({
      data: {
        userId,
        editorStateJson: JSON.stringify(data.editorState),
        sourceImageKey: data.sourceImageKey,
      },
    });
  }

  async findAll(userId: string) {
    const designs = await this.prisma.design.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
    });

    return designs.map(design => ({
      ...design,
      editorState: JSON.parse(design.editorStateJson) as EditorState,
    }));
  }

  async findOne(id: string, userId: string) {
    const design = await this.prisma.design.findFirst({
      where: { id, userId },
    });

    if (!design) {
      throw new NotFoundException('Design not found');
    }

    return {
      ...design,
      editorState: JSON.parse(design.editorStateJson) as EditorState,
    };
  }

  async update(id: string, userId: string, editorState: EditorState) {
    // Verify ownership
    await this.findOne(id, userId);

    return this.prisma.design.update({
      where: { id },
      data: {
        editorStateJson: JSON.stringify(editorState),
      },
    });
  }

  async updateProcessedImages(id: string, finalKey: string, previewKey: string) {
    return this.prisma.design.update({
      where: { id },
      data: {
        finalImageKey: finalKey,
        previewKey,
      },
    });
  }

  async delete(id: string, userId: string) {
    // Verify ownership
    await this.findOne(id, userId);

    await this.prisma.design.delete({
      where: { id },
    });
  }
}
