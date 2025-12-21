import { PrismaClient } from '@prisma/client';
import sharp from 'sharp';
import * as AWS from 'aws-sdk';

const prisma = new PrismaClient();

export class ImagesProcessor {
  private s3: AWS.S3;
  private bucket: string;

  constructor() {
    const endpoint = process.env.S3_ENDPOINT;

    this.s3 = new AWS.S3({
      accessKeyId: process.env.AWS_ACCESS_KEY_ID,
      secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
      region: process.env.AWS_REGION || 'us-east-1',
      endpoint: endpoint || undefined,
      s3ForcePathStyle: !!endpoint,
      signatureVersion: 'v4',
    });

    this.bucket = process.env.AWS_S3_BUCKET || 'snapprint';
  }

  async renderDesign(designId: string) {
    console.log(`🎨 Rendering design ${designId}...`);

    const design = await prisma.design.findUnique({
      where: { id: designId },
    });

    if (!design) {
      throw new Error(`Design ${designId} not found`);
    }

    const editorState = JSON.parse(design.editorStateJson);

    // Get source image from storage
    const sourceImage = await this.s3.getObject({
      Bucket: this.bucket,
      Key: editorState.sourceImageKey,
    }).promise();

    if (!sourceImage.Body) {
      throw new Error('Source image not found');
    }

    // Apply transformations
    let pipeline = sharp(sourceImage.Body as Buffer);

    // Apply filters
    const filters = editorState.filters;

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

    // Apply crop if specified
    if (editorState.crop) {
      pipeline = pipeline.extract({
        left: Math.round(editorState.crop.x),
        top: Math.round(editorState.crop.y),
        width: Math.round(editorState.crop.width),
        height: Math.round(editorState.crop.height),
      });
    }

    // Generate final image
    const finalBuffer = await pipeline.jpeg({ quality: 100 }).toBuffer();

    // Generate preview
    const previewBuffer = await sharp(finalBuffer)
      .resize(800, 800, { fit: 'inside' })
      .jpeg({ quality: 80 })
      .toBuffer();

    // Upload to storage
    const finalKey = `designs/final/${designId}-${Date.now()}.jpg`;
    const previewKey = `designs/previews/${designId}-${Date.now()}.jpg`;

    await Promise.all([
      this.s3.putObject({
        Bucket: this.bucket,
        Key: finalKey,
        Body: finalBuffer,
        ContentType: 'image/jpeg',
      }).promise(),
      this.s3.putObject({
        Bucket: this.bucket,
        Key: previewKey,
        Body: previewBuffer,
        ContentType: 'image/jpeg',
      }).promise(),
    ]);

    // Update design
    await prisma.design.update({
      where: { id: designId },
      data: {
        finalImageKey: finalKey,
        previewKey,
      },
    });

    console.log(`✅ Design ${designId} rendered successfully`);

    return { finalKey, previewKey };
  }
}
