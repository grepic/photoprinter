import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as AWS from 'aws-sdk';
import { v4 as uuidv4 } from 'uuid';

@Injectable()
export class StorageService {
  private s3: AWS.S3;
  private bucket: string;
  private publicUrl: string;

  constructor(private configService: ConfigService) {
    const endpoint = this.configService.get('S3_ENDPOINT');

    this.s3 = new AWS.S3({
      accessKeyId: this.configService.get('AWS_ACCESS_KEY_ID'),
      secretAccessKey: this.configService.get('AWS_SECRET_ACCESS_KEY'),
      region: this.configService.get('AWS_REGION', 'us-east-1'),
      endpoint: endpoint || undefined,
      s3ForcePathStyle: !!endpoint, // Required for MinIO
      signatureVersion: 'v4',
    });

    this.bucket = this.configService.get('AWS_S3_BUCKET', 'snapprint');
    this.publicUrl = this.configService.get('S3_PUBLIC_URL', '');
  }

  async upload(
    buffer: Buffer,
    contentType: string,
    folder: string = 'uploads',
    metadata?: Record<string, string>
  ): Promise<string> {
    const key = `${folder}/${uuidv4()}-${Date.now()}`;

    await this.s3.putObject({
      Bucket: this.bucket,
      Key: key,
      Body: buffer,
      ContentType: contentType,
      Metadata: metadata,
    }).promise();

    return key;
  }

  async getUploadUrl(
    folder: string = 'uploads',
    contentType: string = 'image/jpeg'
  ): Promise<{ url: string; key: string }> {
    const key = `${folder}/${uuidv4()}-${Date.now()}`;

    const url = await this.s3.getSignedUrlPromise('putObject', {
      Bucket: this.bucket,
      Key: key,
      ContentType: contentType,
      Expires: 3600, // 1 hour
    });

    return { url, key };
  }

  async getDownloadUrl(key: string, expiresIn: number = 3600): Promise<string> {
    return this.s3.getSignedUrlPromise('getObject', {
      Bucket: this.bucket,
      Key: key,
      Expires: expiresIn,
    });
  }

  getPublicUrl(key: string): string {
    if (this.publicUrl) {
      return `${this.publicUrl}/${key}`;
    }
    return `https://${this.bucket}.s3.amazonaws.com/${key}`;
  }

  async delete(key: string): Promise<void> {
    await this.s3.deleteObject({
      Bucket: this.bucket,
      Key: key,
    }).promise();
  }

  async exists(key: string): Promise<boolean> {
    try {
      await this.s3.headObject({
        Bucket: this.bucket,
        Key: key,
      }).promise();
      return true;
    } catch (error) {
      return false;
    }
  }

  async getBuffer(key: string): Promise<Buffer> {
    const result = await this.s3.getObject({
      Bucket: this.bucket,
      Key: key,
    }).promise();

    return result.Body as Buffer;
  }
}
