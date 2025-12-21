import { PrismaClient } from '@prisma/client';
import { PDFDocument, rgb, StandardFonts } from 'pdf-lib';
import sharp from 'sharp';
import * as AWS from 'aws-sdk';

const prisma = new PrismaClient();

export class CalendarProcessor {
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

  async generateCalendar(orderId: string) {
    console.log(`📅 Generating calendar for order ${orderId}...`);

    const order = await prisma.order.findUnique({
      where: { id: orderId },
    });

    if (!order || !order.calendarDataJson) {
      throw new Error('Order or calendar data not found');
    }

    const calendarData = JSON.parse(order.calendarDataJson);

    // Create PDF
    const pdfDoc = await PDFDocument.create();
    const font = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

    const months = [
      'January', 'February', 'March', 'April', 'May', 'June',
      'July', 'August', 'September', 'October', 'November', 'December'
    ];

    // Generate 12 pages (one per month)
    for (let i = 0; i < 12; i++) {
      const page = pdfDoc.addPage([612, 792]); // 8.5 x 11 inches at 72 DPI
      const { width, height } = page.getSize();

      // Add month name
      const monthIndex = (calendarData.startMonth - 1 + i) % 12;
      const year = calendarData.startYear + Math.floor((calendarData.startMonth - 1 + i) / 12);
      const monthText = `${months[monthIndex]} ${year}`;

      page.drawText(monthText, {
        x: 50,
        y: height - 50,
        size: 32,
        font,
        color: rgb(0, 0, 0),
      });

      // Get image for this month
      if (calendarData.photos[i]) {
        try {
          const imageData = await this.s3.getObject({
            Bucket: this.bucket,
            Key: calendarData.photos[i],
          }).promise();

          if (imageData.Body) {
            // Resize image to fit calendar
            const resizedImage = await sharp(imageData.Body as Buffer)
              .resize(512, 512, { fit: 'inside' })
              .jpeg()
              .toBuffer();

            const pdfImage = await pdfDoc.embedJpg(resizedImage);
            const imgDims = pdfImage.scale(0.75);

            page.drawImage(pdfImage, {
              x: (width - imgDims.width) / 2,
              y: height - 50 - 32 - 20 - imgDims.height,
              width: imgDims.width,
              height: imgDims.height,
            });
          }
        } catch (error) {
          console.error(`Failed to add image for month ${i}:`, error);
        }
      }

      // Add caption if provided
      if (calendarData.captions && calendarData.captions[i]) {
        page.drawText(calendarData.captions[i], {
          x: 50,
          y: 100,
          size: 14,
          font,
          color: rgb(0.3, 0.3, 0.3),
        });
      }

      // Add simple calendar grid (simplified version)
      const gridY = 80;
      page.drawText('S  M  T  W  T  F  S', {
        x: 50,
        y: gridY,
        size: 10,
        font,
        color: rgb(0, 0, 0),
      });
    }

    // Save PDF
    const pdfBytes = await pdfDoc.save();

    // Upload to storage
    const calendarKey = `calendars/${orderId}-${Date.now()}.pdf`;

    await this.s3.putObject({
      Bucket: this.bucket,
      Key: calendarKey,
      Body: pdfBytes,
      ContentType: 'application/pdf',
    }).promise();

    console.log(`✅ Calendar generated: ${calendarKey}`);

    // Update order with calendar file reference
    await prisma.orderEvent.create({
      data: {
        orderId,
        type: 'note_added',
        payloadJson: JSON.stringify({
          note: 'Calendar PDF generated',
          calendarKey,
        }),
      },
    });

    return { calendarKey };
  }
}
