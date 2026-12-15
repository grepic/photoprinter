import { BadRequestException, Inject, Injectable, Logger, NotFoundException } from '@nestjs/common';
import type { Design } from '@prisma/client';
import { previewTarget, printTargetsOf, renderDesign, type Storage } from '@snapprint/core';
import type { DesignPreviewResponse, EditorState } from '@snapprint/shared';
import { PrismaService } from '../prisma/prisma.service';
import { STORAGE } from '../core/tokens';
import { TemplateAssetsService, UnknownTemplateError } from '../core/template-assets.service';
import { isOwnImageKey, previewKeyOf } from '../images/image-keys';
import { ProductsService, variantMetadata } from '../products/products.service';
import { parseJson } from '../common/json';

const PREVIEW_MAX_SIDE = 1200;
const GALLERY_MAX_SIDE = 600;
const URL_TTL = 24 * 3600;

@Injectable()
export class DesignsService {
  private readonly log = new Logger(DesignsService.name);
  /** Recently used preview photos, so slider moves don't re-read storage. */
  private sources = new Map<string, Buffer>();

  constructor(
    private prisma: PrismaService,
    @Inject(STORAGE) private storage: Storage,
    private assets: TemplateAssetsService,
    private products: ProductsService,
  ) {}

  /** Checks that the photo belongs to the user and that every frame/sticker exists. */
  private async checkState(userId: string, state: EditorState) {
    const owner = await this.prisma.user.findUnique({ where: { id: userId }, select: { formerGuestIds: true } });
    const ownerIds = [userId, ...(owner?.formerGuestIds ?? [])];
    for (const key of new Set([state.sourceImageKey, ...(state.layout?.photos ?? [])])) {
      if (!isOwnImageKey(ownerIds, key) || !(await this.storage.exists(key))) {
        throw new BadRequestException('Unknown photo: upload it first');
      }
    }
    try {
      return await this.assets.load(TemplateAssetsService.templateIds(state));
    } catch (e) {
      if (e instanceof UnknownTemplateError) throw new BadRequestException(e.message);
      throw e;
    }
  }

  private async previewSource(key: string): Promise<Buffer> {
    const cached = this.sources.get(key);
    if (cached) return cached;
    const buf = await this.storage.get(previewKeyOf(key));
    if (this.sources.size >= 50) this.sources.delete(this.sources.keys().next().value as string);
    this.sources.set(key, buf);
    return buf;
  }

  /** Screen-size photos of a collage, by image key. */
  private async layoutSources(state: EditorState): Promise<Map<string, Buffer> | undefined> {
    if (!state.layout) return undefined;
    const keys = [...new Set(state.layout.photos)];
    return new Map(await Promise.all(keys.map(async (key) => [key, await this.previewSource(key)] as [string, Buffer])));
  }

  /** Renders the design from the screen-size photo; identical to the print except for resolution. */
  async preview(userId: string, state: EditorState, productVariantId?: string): Promise<DesignPreviewResponse> {
    const assets = await this.checkState(userId, state);
    let target: { width: number; height: number } | undefined;
    if (productVariantId) {
      const variant = await this.products.getOrderableVariant(productVariantId);
      target = previewTarget(printTargetsOf(variantMetadata(variant))[0], PREVIEW_MAX_SIDE);
    }
    const result = await renderDesign({
      source: await this.previewSource(state.sourceImageKey),
      layoutSources: await this.layoutSources(state),
      editorState: state,
      assets,
      target,
      maxSide: PREVIEW_MAX_SIDE,
      quality: 80,
    });
    return {
      image: `data:image/jpeg;base64,${result.buffer.toString('base64')}`,
      width: result.width,
      height: result.height,
    };
  }

  async create(userId: string, state: EditorState) {
    await this.checkState(userId, state);
    const design = await this.prisma.design.create({
      data: { userId, editorStateJson: JSON.stringify(state), sourceImageKey: state.sourceImageKey },
    });
    return this.serialize(await this.renderGalleryPreview(design, state));
  }

  async update(id: string, userId: string, state: EditorState) {
    const design = await this.findOwned(id, userId);
    if (await this.prisma.order.count({ where: { designId: id, status: { not: 'pending_payment' } } })) {
      throw new BadRequestException('This design was already ordered; save it as a new design instead');
    }
    await this.checkState(userId, state);
    const updated = await this.prisma.design.update({
      where: { id: design.id },
      data: { editorStateJson: JSON.stringify(state), sourceImageKey: state.sourceImageKey },
    });
    return this.serialize(await this.renderGalleryPreview(updated, state));
  }

  async findAll(userId: string) {
    const designs = await this.prisma.design.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    return Promise.all(designs.map((d) => this.serialize(d)));
  }

  async findOne(id: string, userId: string) {
    return this.serialize(await this.findOwned(id, userId));
  }

  async delete(id: string, userId: string) {
    const design = await this.findOwned(id, userId);
    if (await this.prisma.order.count({ where: { designId: id } })) {
      throw new BadRequestException('This design has orders and cannot be deleted');
    }
    await this.prisma.design.delete({ where: { id } });
    if (design.previewKey) await this.storage.delete(design.previewKey).catch(() => undefined);
  }

  async findOwned(id: string, userId: string): Promise<Design> {
    const design = await this.prisma.design.findFirst({ where: { id, userId } });
    if (!design) throw new NotFoundException('Design not found');
    return design;
  }

  async serialize(d: Design) {
    return {
      id: d.id,
      userId: d.userId,
      sourceImageKey: d.sourceImageKey,
      editorState: parseJson<EditorState | null>(d.editorStateJson, null),
      previewUrl: d.previewKey ? await this.storage.signedGetUrl(d.previewKey, URL_TTL) : null,
      createdAt: d.createdAt,
      updatedAt: d.updatedAt,
    };
  }

  /** Small rendered image for the gallery and order screens. A failure only leaves it without a picture. */
  private async renderGalleryPreview(design: Design, state: EditorState): Promise<Design> {
    try {
      const assets = await this.assets.load(TemplateAssetsService.templateIds(state));
      const result = await renderDesign({
        source: await this.previewSource(state.sourceImageKey),
        layoutSources: await this.layoutSources(state),
        editorState: state,
        assets,
        maxSide: GALLERY_MAX_SIDE,
        quality: 80,
      });
      const key = `designs/${design.userId}/${design.id}.jpg`;
      await this.storage.put(key, result.buffer, 'image/jpeg');
      return this.prisma.design.update({ where: { id: design.id }, data: { previewKey: key } });
    } catch (e) {
      this.log.warn(`Gallery preview for design ${design.id} failed: ${(e as Error).message}`);
      return design;
    }
  }
}
