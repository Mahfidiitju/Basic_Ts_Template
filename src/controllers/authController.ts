import { Request, Response } from 'express';
import { StatusCodes } from 'http-status-codes';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import winston from 'winston';
import { User } from '../db/models/user';
import { Role } from '../db/models/role';
import redisService from '../utils/redis';
import mailService from '../utils/mail';
import { cacheUserPermissions } from '../middlewares/rbac';

const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || 'info',
  format: winston.format.json(),
  transports: [new winston.transports.Console()],
});

interface RegisterRequest {
  email: string;
  password: string;
  name: string;
}

interface LoginRequest {
  email: string;
  password: string;
}

interface VerifyOtpRequest {
  email: string;
  otp: string;
}

interface ForgotPasswordRequest {
  email: string;
}

interface ResetPasswordRequest {
  token: string;
  password: string;
}

const generateOTP = (): string => {
  return Math.floor(100000 + Math.random() * 900000).toString();
};

const generateResetToken = (): string => {
  return require('crypto').randomBytes(32).toString('hex');
};

const generateJWT = (user: any): string => {
  const payload = {
    id: user.id,
    email: user.email,
    role: user.role?.name || 'guest',
  };

  return jwt.sign(payload, process.env.JWT_SECRET || 'default-secret', {
    expiresIn: process.env.JWT_EXPIRY || '7d',
  });
};

export class AuthController {
  /**
   * Register new user with OTP verification
   */
  static async register(req: Request, res: Response): Promise<void> {
    try {
      const { email, password, name } = req.body as RegisterRequest;

      if (!email || !password || !name) {
        res.status(StatusCodes.BAD_REQUEST).json({
          success: false,
          error: 'Email, password, and name are required',
        });
        return;
      }

      const existingUser = await User.findOne({ where: { email } });
      if (existingUser) {
        res.status(StatusCodes.CONFLICT).json({
          success: false,
          error: 'Email already registered',
        });
        return;
      }

      const hashedPassword = await bcrypt.hash(password, 10);
      const otp = generateOTP();

      const tempUserKey = `temp_user:${email}`;
      await redisService.setJson(
        tempUserKey,
        {
          email,
          password: hashedPassword,
          name,
          otp,
          createdAt: Date.now(),
        },
        900 // 15 minutes expiry
      );

      const otpSent = await mailService.send({
        to: email,
        subject: 'Email Verification OTP',
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 600px;">
            <h2>Email Verification</h2>
            <p>Hello ${name},</p>
            <p>Your OTP for email verification is:</p>
            <h1 style="color: #007bff; letter-spacing: 2px;">${otp}</h1>
            <p>This OTP will expire in 15 minutes.</p>
            <p>If you didn't request this, please ignore this email.</p>
          </div>
        `,
        text: `Your OTP is: ${otp}. This will expire in 15 minutes.`,
      });

      if (!otpSent) {
        res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({
          success: false,
          error: 'Failed to send OTP email',
        });
        return;
      }

      logger.info(`Registration OTP sent to ${email}`);

      res.status(StatusCodes.OK).json({
        success: true,
        message: 'OTP sent to your email. Please verify within 15 minutes.',
        data: { email },
      });
    } catch (error) {
      logger.error('Registration error:', error);
      res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({
        success: false,
        error: 'Registration failed',
      });
    }
  }

  /**
   * Verify OTP and create user account
   */
  static async verifyOtp(req: Request, res: Response): Promise<void> {
    try {
      const { email, otp } = req.body as VerifyOtpRequest;

      if (!email || !otp) {
        res.status(StatusCodes.BAD_REQUEST).json({
          success: false,
          error: 'Email and OTP are required',
        });
        return;
      }

      const tempUserKey = `temp_user:${email}`;
      const tempUserData = await redisService.getJson(tempUserKey);

      if (!tempUserData) {
        res.status(StatusCodes.NOT_FOUND).json({
          success: false,
          error: 'Verification session expired. Please register again.',
        });
        return;
      }

      if (tempUserData.otp !== otp) {
        res.status(StatusCodes.BAD_REQUEST).json({
          success: false,
          error: 'Invalid OTP',
        });
        return;
      }

      const guestRole = await Role.findOne({ where: { name: 'user' } });

      const newUser = await User.create({
        email: tempUserData.email,
        password: tempUserData.password,
        name: tempUserData.name,
        email_verified_at: new Date(),
        role_id: guestRole?.id,
      });

      await redisService.delete(tempUserKey);

      logger.info(`User registered and verified: ${email}`);

      const token = generateJWT(newUser);

      // Cache user permissions
      await cacheUserPermissions(newUser.id.toString(), ['users:read', 'posts:create']);

      // Send welcome email
      await mailService.sendWelcomeEmail(email, newUser.name);

      res.status(StatusCodes.CREATED).json({
        success: true,
        message: 'Email verified successfully. Account created!',
        data: {
          user: {
            id: newUser.id,
            email: newUser.email,
            name: newUser.name,
          },
          token,
        },
      });
    } catch (error) {
      logger.error('OTP verification error:', error);
      res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({
        success: false,
        error: 'OTP verification failed',
      });
    }
  }

  /**
   * User login
   */
  static async login(req: Request, res: Response): Promise<void> {
    try {
      const { email, password } = req.body as LoginRequest;

      if (!email || !password) {
        res.status(StatusCodes.BAD_REQUEST).json({
          success: false,
          error: 'Email and password are required',
        });
        return;
      }

      const user = await User.findOne({
        where: { email },
        include: [{ model: Role, as: 'role' }],
      });

      if (!user) {
        res.status(StatusCodes.UNAUTHORIZED).json({
          success: false,
          error: 'Invalid credentials',
        });
        return;
      }

      const isPasswordValid = await bcrypt.compare(password, user.password);
      if (!isPasswordValid) {
        res.status(StatusCodes.UNAUTHORIZED).json({
          success: false,
          error: 'Invalid credentials',
        });
        return;
      }

      const token = generateJWT(user);

      // Cache user permissions
      await cacheUserPermissions(user.id.toString(), ['users:read', 'posts:create']);

      logger.info(`User logged in: ${email}`);

      res.status(StatusCodes.OK).json({
        success: true,
        message: 'Login successful',
        data: {
          user: {
            id: user.id,
            email: user.email,
            name: user.name,
            role: user.role?.name,
          },
          token,
        },
      });
    } catch (error) {
      logger.error('Login error:', error);
      res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({
        success: false,
        error: 'Login failed',
      });
    }
  }

  /**
   * Forgot password - send reset link
   */
  static async forgotPassword(req: Request, res: Response): Promise<void> {
    try {
      const { email } = req.body as ForgotPasswordRequest;

      if (!email) {
        res.status(StatusCodes.BAD_REQUEST).json({
          success: false,
          error: 'Email is required',
        });
        return;
      }

      const user = await User.findOne({ where: { email } });

      if (!user) {
        res.status(StatusCodes.NOT_FOUND).json({
          success: false,
          error: 'User not found',
        });
        return;
      }

      const resetToken = generateResetToken();
      const resetKey = `password_reset:${resetToken}`;

      await redisService.setJson(
        resetKey,
        {
          userId: user.id,
          email: user.email,
          createdAt: Date.now(),
        },
        3600 // 1 hour expiry
      );

      const resetLink = `${process.env.APP_URL || 'http://localhost:3001'}/reset-password?token=${resetToken}`;

      const emailSent = await mailService.sendPasswordResetEmail(email, resetLink, user.name);

      if (!emailSent) {
        res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({
          success: false,
          error: 'Failed to send reset email',
        });
        return;
      }

      logger.info(`Password reset email sent to ${email}`);

      res.status(StatusCodes.OK).json({
        success: true,
        message: 'Password reset link sent to your email',
        data: { email },
      });
    } catch (error) {
      logger.error('Forgot password error:', error);
      res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({
        success: false,
        error: 'Forgot password request failed',
      });
    }
  }

  /**
   * Reset password with token
   */
  static async resetPassword(req: Request, res: Response): Promise<void> {
    try {
      const { token, password } = req.body as ResetPasswordRequest;

      if (!token || !password) {
        res.status(StatusCodes.BAD_REQUEST).json({
          success: false,
          error: 'Token and password are required',
        });
        return;
      }

      const resetKey = `password_reset:${token}`;
      const resetData = await redisService.getJson(resetKey);

      if (!resetData) {
        res.status(StatusCodes.BAD_REQUEST).json({
          success: false,
          error: 'Invalid or expired reset token',
        });
        return;
      }

      const hashedPassword = await bcrypt.hash(password, 10);

      await User.update(
        { password: hashedPassword },
        { where: { id: resetData.userId } }
      );

      await redisService.delete(resetKey);

      logger.info(`Password reset for user ${resetData.userId}`);

      res.status(StatusCodes.OK).json({
        success: true,
        message: 'Password reset successfully. You can now login with new password.',
      });
    } catch (error) {
      logger.error('Reset password error:', error);
      res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({
        success: false,
        error: 'Password reset failed',
      });
    }
  }

  /**
   * Resend OTP for verification
   */
  static async resendOtp(req: Request, res: Response): Promise<void> {
    try {
      const { email } = req.body;

      if (!email) {
        res.status(StatusCodes.BAD_REQUEST).json({
          success: false,
          error: 'Email is required',
        });
        return;
      }

      const tempUserKey = `temp_user:${email}`;
      const tempUserData = await redisService.getJson(tempUserKey);

      if (!tempUserData) {
        res.status(StatusCodes.NOT_FOUND).json({
          success: false,
          error: 'No pending registration for this email',
        });
        return;
      }

      const otp = generateOTP();
      tempUserData.otp = otp;

      await redisService.setJson(tempUserKey, tempUserData, 900);

      const emailSent = await mailService.send({
        to: email,
        subject: 'Email Verification OTP - Resend',
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 600px;">
            <h2>Email Verification</h2>
            <p>Hello ${tempUserData.name},</p>
            <p>Your new OTP for email verification is:</p>
            <h1 style="color: #007bff; letter-spacing: 2px;">${otp}</h1>
            <p>This OTP will expire in 15 minutes.</p>
          </div>
        `,
        text: `Your OTP is: ${otp}. This will expire in 15 minutes.`,
      });

      if (!emailSent) {
        res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({
          success: false,
          error: 'Failed to send OTP email',
        });
        return;
      }

      logger.info(`OTP resent to ${email}`);

      res.status(StatusCodes.OK).json({
        success: true,
        message: 'New OTP sent to your email',
      });
    } catch (error) {
      logger.error('Resend OTP error:', error);
      res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({
        success: false,
        error: 'Resend OTP failed',
      });
    }
  }
}

export default AuthController;
