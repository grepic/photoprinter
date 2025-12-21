import { Injectable, BadRequestException } from '@nestjs/common';
import { StorageService } from '../storage/storage.service';
import * as sharp from 'sharp';

@Injectable()
export class ImagesService {
  constructor(private storageService: StorageService) {}

  async uploadImage(file: Express.Multer.File, userId: string): Promise<{
    originalKey: string;
    previewKey: string;
  }> {
    // Validate image
    if (!file.mimetype.startsWith('image/')) {
      throw new BadRequestException('File must be an image');
    }

    // Process original
    const processedBuffer = await sharp(file.buffer)
      .resize(4000, 4000, { fit: 'inside', withoutEnlargement: true })
      .jpeg({ quality: 95 })
      .toBuffer();

    // Create preview/thumbnail
    const previewBuffer = await sharp(file.buffer)
      .resize(800, 800, { fit: 'inside' })
      .jpeg({ quality: 80 })
      .toBuffer();

    // Upload both
    const [originalKey, previewKey] = await Promise.all([
      this.storageService.upload(processedBuffer, 'image/jpeg', `images/${userId}`, {
        userId,
        type: 'original',
      }),
      this.storageService.upload(previewBuffer, 'image/jpeg', `images/${userId}/previews`, {
        userId,
        type: 'preview',
      }),
    ]);

    return { originalKey, previewKey };
  }

  async getSignedUploadUrl(userId: string) {
    return this.storageService.getUploadUrl(`images/${userId}`, 'image/jpeg');
  }

  async processDesignImage(
    sourceKey: string,
    filters: any,
    crop?: any
  ): Promise<{ finalKey: string; previewKey: string }> {
    // Get source image
    const sourceBuffer = await this.storageService.getBuffer(sourceKey);

    // Apply transformations
    let pipeline = sharp(sourceBuffer);

    // Apply crop if specified
    if (crop) {
      pipeline = pipeline.extract({
        left: Math.round(crop.x),
        top: Math.round(crop.y),
        width: Math.round(crop.width),
        height: Math.round(crop.height),
      });
    }

    // Apply filters
    if (filters.brightness !== 0) {
      pipeline = pipeline.modulate({
        brightness: 1 + (filters.brightness / 100),
      });
    }

    if (filters.saturation !== 0) {
      pipeline = pipeline.modulate({
        saturation: 1 + (filters.saturation / 100),
      });
    }

    if (filters.blur > 0) {
      pipeline = pipeline.blur(filters.blur / 10);
    }

    // Generate final print-ready version
    const finalBuffer = await pipeline
      .jpeg({ quality: 100 })
      .toBuffer();

    // Generate preview
    const previewBuffer = await sharp(finalBuffer)
      .resize(800, 800, { fit: 'inside' })
      .jpeg({ quality: 80 })
      .toBuffer();

    // Upload both
    const [finalKey, previewKey] = await Promise.all([
      this.storageService.upload(finalBuffer, 'image/jpeg', 'designs/final'),
      this.storageService.upload(previewBuffer, 'image/jpeg', 'designs/previews'),
    ]);

    return { finalKey, previewKey };
  }
}
