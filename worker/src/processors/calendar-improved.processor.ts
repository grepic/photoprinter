import { PrismaClient } from '@prisma/client';
import { PDFDocument, rgb, StandardFonts, PDFPage } from 'pdf-lib';
import sharp from 'sharp';
import * as AWS from 'aws-sdk';

const prisma = new PrismaClient();

const CALENDAR_THEMES = {
  modern: {
    primaryColor: rgb(0.39, 0.4, 0.95), // #6366f1
    secondaryColor: rgb(0.55, 0.36, 0.96), // #8b5cf6
    textColor: rgb(0.1, 0.1, 0.1),
    bgColor: rgb(1, 1, 1),
  },
  classic: {
    primaryColor: rgb(0.2, 0.2, 0.2),
    secondaryColor: rgb(0.4, 0.4, 0.4),
    textColor: rgb(0, 0, 0),
    bgColor: rgb(0.98, 0.98, 0.95),
  },
  minimalist: {
    primaryColor: rgb(0, 0, 0),
    secondaryColor: rgb(0.5, 0.5, 0.5),
    textColor: rgb(0.2, 0.2, 0.2),
    bgColor: rgb(1, 1, 1),
  },
  colorful: {
    primaryColor: rgb(0.96, 0.4, 0.54), // Pink
    secondaryColor: rgb(0.25, 0.7, 0.84), // Blue
    textColor: rgb(0.1, 0.1, 0.1),
    bgColor: rgb(1, 0.98, 0.94),
  },
};

export class ImprovedCalendarProcessor {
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
    console.log(`📅 Generating improved calendar for order ${orderId}...`);

    const order = await prisma.order.findUnique({
      where: { id: orderId },
    });

    if (!order || !order.calendarDataJson) {
      throw new Error('Order or calendar data not found');
    }

    const calendarData = JSON.parse(order.calendarDataJson);
    const theme = CALENDAR_THEMES[calendarData.theme as keyof typeof CALENDAR_THEMES] || CALENDAR_THEMES.modern;

    const pdfDoc = await PDFDocument.create();
    const boldFont = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
    const regularFont = await pdfDoc.embedFont(StandardFonts.Helvetica);

    const months = [
      'January', 'February', 'March', 'April', 'May', 'June',
      'July', 'August', 'September', 'October', 'November', 'December'
    ];

    for (let i = 0; i < 12; i++) {
      const page = pdfDoc.addPage([612, 792]); // 8.5 x 11 inches
      const { width, height } = page.getSize();

      const monthIndex = (calendarData.startMonth - 1 + i) % 12;
      const year = calendarData.startYear + Math.floor((calendarData.startMonth - 1 + i) / 12);

      await this.renderMonthPage(
        page,
        months[monthIndex],
        year,
        calendarData.photos[i],
        calendarData.captions?.[i],
        theme,
        boldFont,
        regularFont
      );
    }

    const pdfBytes = await pdfDoc.save();
    const calendarKey = `calendars/${orderId}-${Date.now()}.pdf`;

    await this.s3.putObject({
      Bucket: this.bucket,
      Key: calendarKey,
      Body: pdfBytes,
      ContentType: 'application/pdf',
    }).promise();

    console.log(`✅ Improved calendar generated: ${calendarKey}`);

    await prisma.orderEvent.create({
      data: {
        orderId,
        type: 'note_added',
        payloadJson: JSON.stringify({
          note: 'Calendar PDF generated with theme',
          calendarKey,
        }),
      },
    });

    return { calendarKey };
  }

  private async renderMonthPage(
    page: PDFPage,
    monthName: string,
    year: number,
    photoKey: string,
    caption: string | undefined,
    theme: any,
    boldFont: any,
    regularFont: any
  ) {
    const { width, height } = page.getSize();
    const margin = 50;

    // Draw background
    page.drawRectangle({
      x: 0,
      y: 0,
      width,
      height,
      color: theme.bgColor,
    });

    // Draw month and year header
    const headerHeight = 80;
    page.drawRectangle({
      x: 0,
      y: height - headerHeight,
      width,
      height: headerHeight,
      color: theme.primaryColor,
    });

    page.drawText(`${monthName} ${year}`, {
      x: margin,
      y: height - 50,
      size: 36,
      font: boldFont,
      color: rgb(1, 1, 1),
    });

    // Add photo
    if (photoKey) {
      try {
        const imageData = await this.s3.getObject({
          Bucket: this.bucket,
          Key: photoKey,
        }).promise();

        if (imageData.Body) {
          const resizedImage = await sharp(imageData.Body as Buffer)
            .resize(500, 350, { fit: 'cover' })
            .jpeg({ quality: 95 })
            .toBuffer();

          const pdfImage = await page.doc.embedJpg(resizedImage);
          const imgDims = pdfImage.scale(1);

          const imgX = (width - imgDims.width) / 2;
          const imgY = height - headerHeight - 30 - imgDims.height;

          page.drawImage(pdfImage, {
            x: imgX,
            y: imgY,
            width: imgDims.width,
            height: imgDims.height,
          });

          // Add caption if provided
          if (caption) {
            page.drawText(caption, {
              x: margin,
              y: imgY - 30,
              size: 14,
              font: regularFont,
              color: theme.textColor,
              maxWidth: width - 2 * margin,
            });
          }
        }
      } catch (error) {
        console.error(`Failed to add image for month ${monthName}:`, error);
      }
    }

    // Draw calendar grid
    await this.drawCalendarGrid(page, monthName, year, theme, regularFont);
  }

  private async drawCalendarGrid(
    page: PDFPage,
    monthName: string,
    year: number,
    theme: any,
    font: any
  ) {
    const { width } = page.getSize();
    const gridY = 150;
    const gridHeight = 120;
    const cellWidth = (width - 100) / 7;
    const cellHeight = 20;

    const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

    // Draw day headers
    for (let i = 0; i < 7; i++) {
      page.drawText(days[i], {
        x: 50 + i * cellWidth + 10,
        y: gridY,
        size: 10,
        font,
        color: theme.primaryColor,
      });
    }

    // Calculate days in month and starting day
    const monthIndex = [
      'January', 'February', 'March', 'April', 'May', 'June',
      'July', 'August', 'September', 'October', 'November', 'December'
    ].indexOf(monthName);

    const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
    const firstDay = new Date(year, monthIndex, 1).getDay();

    // Draw date numbers
    let currentRow = 0;
    for (let day = 1; day <= daysInMonth; day++) {
      const dayOfWeek = (firstDay + day - 1) % 7;
      if (dayOfWeek === 0 && day > 1) currentRow++;

      page.drawText(day.toString(), {
        x: 50 + dayOfWeek * cellWidth + 10,
        y: gridY - 20 - currentRow * cellHeight,
        size: 9,
        font,
        color: theme.textColor,
      });
    }
  }
}
