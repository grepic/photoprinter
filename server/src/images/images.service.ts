import { BadRequestException, Inject, Injectable, UnsupportedMediaTypeException } from '@nestjs/common';
import { randomUUID } from 'crypto';
import sharp from 'sharp';
import type { Storage } from '@snapprint/core';
import { IMAGE_UPLOAD_LIMITS, type UploadImageResponse } from '@snapprint/shared';
import { STORAGE } from '../core/tokens';
import { originalKey, previewKeyOf } from './image-keys';

const PREVIEW_SIDE = 1600;

@Injectable()
export class ImagesService {
  constructor(@Inject(STORAGE) private storage: Storage) {}

  /**
   * Stores the photo as a full-resolution JPEG (EXIF orientation applied) plus a
   * screen-size preview. The original keeps every pixel: it is what gets printed.
   */
  async upload(userId: string, file: Buffer): Promise<UploadImageResponse> {
    let image: sharp.Sharp;
    let width: number;
    let height: number;
    try {
      image = sharp(file, { failOn: 'error', limitInputPixels: 120_000_000 }).rotate();
      const meta = await image.metadata();
      // metadata() reports the stored size; swap for EXIF orientations 5-8 (rotated 90°).
      const swap = (meta.orientation ?? 1) >= 5;
      width = (swap ? meta.height : meta.width) ?? 0;
      height = (swap ? meta.width : meta.height) ?? 0;
    } catch {
      throw new UnsupportedMediaTypeException(
        'This image format is not supported. Please choose a JPEG, PNG or WebP photo.',
      );
    }
    const { minWidth, minHeight, maxWidth, maxHeight } = IMAGE_UPLOAD_LIMITS;
    if (Math.min(width, height) < Math.min(minWidth, minHeight)) {
      throw new BadRequestException(`The photo is too small to print (at least ${minWidth} px on each side).`);
    }
    if (width > maxWidth || height > maxHeight) {
      throw new BadRequestException(`The photo is too large (at most ${maxWidth} px on each side).`);
    }

    const id = randomUUID();
    const key = originalKey(userId, id);
    const previewKey = previewKeyOf(key);
    const [original, preview] = await Promise.all([
      image.clone().flatten({ background: '#ffffff' }).jpeg({ quality: 95, chromaSubsampling: '4:4:4' }).toBuffer(),
      image
        .clone()
        .flatten({ background: '#ffffff' })
        .resize(PREVIEW_SIDE, PREVIEW_SIDE, { fit: 'inside', withoutEnlargement: true })
        .jpeg({ quality: 82 })
        .toBuffer(),
    ]);
    await Promise.all([
      this.storage.put(key, original, 'image/jpeg', { userId }),
      this.storage.put(previewKey, preview, 'image/jpeg', { userId }),
    ]);
    return {
      originalKey: key,
      previewKey,
      previewUrl: await this.storage.signedGetUrl(previewKey, 24 * 3600),
      width,
      height,
    };
  }
}
