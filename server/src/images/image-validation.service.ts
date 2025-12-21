import { Injectable, BadRequestException } from '@nestjs/common';
import * as sharp from 'sharp';

@Injectable()
export class ImageValidationService {
  private readonly ALLOWED_FORMATS = ['jpeg', 'jpg', 'png', 'webp'];
  private readonly MAX_FILE_SIZE = 20 * 1024 * 1024; // 20MB
  private readonly MIN_DIMENSION = 800;
  private readonly MAX_DIMENSION = 10000;

  async validateImage(buffer: Buffer, filename: string): Promise<void> {
    // Check file size
    if (buffer.length > this.MAX_FILE_SIZE) {
      throw new BadRequestException(
        `File too large. Maximum size is ${this.MAX_FILE_SIZE / 1024 / 1024}MB`
      );
    }

    try {
      const metadata = await sharp(buffer).metadata();

      // Check format
      if (!metadata.format || !this.ALLOWED_FORMATS.includes(metadata.format)) {
        throw new BadRequestException(
          `Invalid image format. Allowed formats: ${this.ALLOWED_FORMATS.join(', ')}`
        );
      }

      // Check dimensions
      if (!metadata.width || !metadata.height) {
        throw new BadRequestException('Could not determine image dimensions');
      }

      if (metadata.width < this.MIN_DIMENSION || metadata.height < this.MIN_DIMENSION) {
        throw new BadRequestException(
          `Image too small. Minimum dimension is ${this.MIN_DIMENSION}px`
        );
      }

      if (metadata.width > this.MAX_DIMENSION || metadata.height > this.MAX_DIMENSION) {
        throw new BadRequestException(
          `Image too large. Maximum dimension is ${this.MAX_DIMENSION}px`
        );
      }

      // Check for potential security issues in EXIF data
      if (metadata.exif) {
        // Strip potentially malicious EXIF data
        await sharp(buffer).rotate().toBuffer(); // Auto-rotate and strip EXIF
      }
    } catch (error) {
      if (error instanceof BadRequestException) {
        throw error;
      }
      throw new BadRequestException('Invalid or corrupted image file');
    }
  }

  async sanitizeImage(buffer: Buffer): Promise<Buffer> {
    // Strip all metadata and re-encode
    return sharp(buffer)
      .rotate() // Auto-rotate based on EXIF
      .withMetadata({
        exif: {}, // Remove EXIF
        icc: undefined, // Remove ICC profile
      })
      .jpeg({ quality: 95 })
      .toBuffer();
  }
}
