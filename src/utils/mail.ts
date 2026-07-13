import nodemailer from 'nodemailer';
import winston from 'winston';

const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || 'info',
  format: winston.format.json(),
  transports: [new winston.transports.Console()],
});

interface EmailOptions {
  to: string | string[];
  subject: string;
  html: string;
  text?: string;
}

class MailService {
  private transporter: any;

  constructor() {
    this.transporter = nodemailer.createTransport({
      host: process.env.MAIL_HOST || 'smtp.gmail.com',
      port: parseInt(process.env.MAIL_PORT || '587'),
      secure: false,
      auth: {
        user: process.env.MAIL_USERNAME,
        pass: process.env.MAIL_PASSWORD,
      },
    });
  }

  async send(options: EmailOptions): Promise<boolean> {
    try {
      const mailOptions = {
        from: `${process.env.MAIL_FROM_NAME} <${process.env.MAIL_FROM_ADDRESS}>`,
        to: Array.isArray(options.to) ? options.to.join(', ') : options.to,
        subject: options.subject,
        html: options.html,
        text: options.text || '',
      };

      await this.transporter.sendMail(mailOptions);
      logger.info(`Email sent to ${options.to}`);
      return true;
    } catch (error) {
      logger.error(`Failed to send email to ${options.to}:`, error);
      return false;
    }
  }

  async sendVerificationEmail(email: string, verificationLink: string, userName?: string): Promise<boolean> {
    const name = userName || email;
    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px;">
        <h2>Email Verification</h2>
        <p>Hello ${name},</p>
        <p>Please verify your email by clicking the link below:</p>
        <p><a href="${verificationLink}" style="background-color: #007bff; color: white; padding: 10px 20px; text-decoration: none; border-radius: 5px; display: inline-block;">Verify Email</a></p>
        <p>Or copy this link: ${verificationLink}</p>
      </div>
    `;

    return this.send({
      to: email,
      subject: 'Verify Your Email Address',
      html,
      text: `Click this link to verify your email: ${verificationLink}`,
    });
  }

  async sendPasswordResetEmail(email: string, resetLink: string, userName?: string): Promise<boolean> {
    const name = userName || email;
    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px;">
        <h2>Password Reset</h2>
        <p>Hello ${name},</p>
        <p>Click the link below to reset your password:</p>
        <p><a href="${resetLink}" style="background-color: #28a745; color: white; padding: 10px 20px; text-decoration: none; border-radius: 5px; display: inline-block;">Reset Password</a></p>
        <p>Or copy this link: ${resetLink}</p>
        <p>This link will expire in 24 hours.</p>
      </div>
    `;

    return this.send({
      to: email,
      subject: 'Reset Your Password',
      html,
      text: `Click this link to reset your password: ${resetLink}`,
    });
  }

  async sendWelcomeEmail(email: string, userName?: string): Promise<boolean> {
    const name = userName || email;
    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px;">
        <h2>Welcome!</h2>
        <p>Hello ${name},</p>
        <p>Welcome to our platform! We're excited to have you.</p>
        <p>You can now log in to your account and start using our services.</p>
      </div>
    `;

    return this.send({
      to: email,
      subject: `Welcome ${name}!`,
      html,
      text: `Welcome ${name}! You can now log in to your account.`,
    });
  }

  async verifyConnection(): Promise<boolean> {
    try {
      await this.transporter.verify();
      logger.info('Mail transporter verified');
      return true;
    } catch (error) {
      logger.error('Mail transporter verification failed:', error);
      return false;
    }
  }
}

export const mailService = new MailService();
export default mailService;
