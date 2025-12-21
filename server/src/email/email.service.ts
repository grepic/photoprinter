import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

/**
 * Email service for sending transactional emails
 * Currently uses console logging for development
 * In production, integrate with SendGrid, AWS SES, or similar
 */
@Injectable()
export class EmailService {
  constructor(private configService: ConfigService) {}

  async sendOrderConfirmation(to: string, orderData: any) {
    const subject = `Order Confirmation - #${orderData.id.slice(0, 8)}`;
    const html = this.getOrderConfirmationTemplate(orderData);

    await this.send({ to, subject, html });
  }

  async sendShippingNotification(to: string, orderData: any) {
    const subject = `Your order has shipped - #${orderData.id.slice(0, 8)}`;
    const html = this.getShippingNotificationTemplate(orderData);

    await this.send({ to, subject, html });
  }

  async sendOrderDelivered(to: string, orderData: any) {
    const subject = `Your order has been delivered - #${orderData.id.slice(0, 8)}`;
    const html = this.getDeliveredTemplate(orderData);

    await this.send({ to, subject, html });
  }

  private async send(options: { to: string; subject: string; html: string }) {
    // In development, just log
    if (this.configService.get('NODE_ENV') === 'development') {
      console.log(`📧 Email to ${options.to}`);
      console.log(`Subject: ${options.subject}`);
      console.log(`HTML length: ${options.html.length} chars`);
      return;
    }

    // TODO: In production, integrate with email service
    // Example for SendGrid:
    // const sgMail = require('@sendgrid/mail');
    // sgMail.setApiKey(this.configService.get('SENDGRID_API_KEY'));
    // await sgMail.send({
    //   to: options.to,
    //   from: 'noreply@snapprint.com',
    //   subject: options.subject,
    //   html: options.html,
    // });
  }

  private getOrderConfirmationTemplate(order: any): string {
    return `
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8">
          <style>
            body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
            .container { max-width: 600px; margin: 0 auto; padding: 20px; }
            .header { background: #6366f1; color: white; padding: 20px; text-align: center; }
            .content { padding: 20px; background: #f9fafb; }
            .order-details { background: white; padding: 15px; margin: 15px 0; border-radius: 8px; }
            .footer { text-align: center; padding: 20px; color: #666; font-size: 12px; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <h1>Order Confirmed!</h1>
            </div>
            <div class="content">
              <p>Thank you for your order! We're excited to print your photos.</p>

              <div class="order-details">
                <h2>Order #${order.id.slice(0, 8)}</h2>
                <p><strong>Product:</strong> ${order.productVariant?.title || 'Photo Print'}</p>
                <p><strong>Quantity:</strong> ${order.quantity}</p>
                <p><strong>Total:</strong> $${(order.totalCents / 100).toFixed(2)}</p>
                <p><strong>Status:</strong> Payment Confirmed</p>
              </div>

              <p>We'll send you another email when your order ships.</p>
            </div>
            <div class="footer">
              <p>SnapPrint Pro | print your memories</p>
            </div>
          </div>
        </body>
      </html>
    `;
  }

  private getShippingNotificationTemplate(order: any): string {
    return `
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8">
          <style>
            body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
            .container { max-width: 600px; margin: 0 auto; padding: 20px; }
            .header { background: #10b981; color: white; padding: 20px; text-align: center; }
            .content { padding: 20px; background: #f9fafb; }
            .tracking { background: white; padding: 15px; margin: 15px 0; border-radius: 8px; text-align: center; }
            .tracking-link { display: inline-block; padding: 12px 24px; background: #6366f1; color: white; text-decoration: none; border-radius: 6px; margin-top: 10px; }
            .footer { text-align: center; padding: 20px; color: #666; font-size: 12px; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <h1>📦 Your Order Has Shipped!</h1>
            </div>
            <div class="content">
              <p>Great news! Your order is on its way.</p>

              <div class="tracking">
                <h2>Order #${order.id.slice(0, 8)}</h2>
                ${order.trackingNumber ? `
                  <p><strong>Tracking Number:</strong> ${order.trackingNumber}</p>
                  ${order.trackingUrl ? `
                    <a href="${order.trackingUrl}" class="tracking-link">Track Your Package</a>
                  ` : ''}
                ` : '<p>Tracking information will be available soon.</p>'}
              </div>

              <p>Your photos will arrive soon!</p>
            </div>
            <div class="footer">
              <p>SnapPrint Pro | print your memories</p>
            </div>
          </div>
        </body>
      </html>
    `;
  }

  private getDeliveredTemplate(order: any): string {
    return `
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8">
          <style>
            body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
            .container { max-width: 600px; margin: 0 auto; padding: 20px; }
            .header { background: #8b5cf6; color: white; padding: 20px; text-align: center; }
            .content { padding: 20px; background: #f9fafb; text-align: center; }
            .footer { text-align: center; padding: 20px; color: #666; font-size: 12px; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <h1>✨ Delivered!</h1>
            </div>
            <div class="content">
              <p style="font-size: 18px;">Your order has been delivered!</p>
              <p>We hope you love your prints. Thank you for choosing SnapPrint Pro!</p>
              <p style="margin-top: 30px;">
                <strong>Order #${order.id.slice(0, 8)}</strong>
              </p>
            </div>
            <div class="footer">
              <p>SnapPrint Pro | print your memories</p>
            </div>
          </div>
        </body>
      </html>
    `;
  }
}
