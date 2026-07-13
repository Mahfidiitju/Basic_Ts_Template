import { Router } from 'express';
import AuthController from '../controllers/authController';

const router = Router();

/**
 * @route POST /api/v1/auth/register
 * @desc User registration with email OTP
 */
router.post('/register', AuthController.register);

/**
 * @route POST /api/v1/auth/verify-otp
 * @desc Verify OTP and create account
 */
router.post('/verify-otp', AuthController.verifyOtp);

/**
 * @route POST /api/v1/auth/resend-otp
 * @desc Resend OTP to email
 */
router.post('/resend-otp', AuthController.resendOtp);

/**
 * @route POST /api/v1/auth/login
 * @desc User login
 */
router.post('/login', AuthController.login);

/**
 * @route POST /api/v1/auth/forgot-password
 * @desc Request password reset
 */
router.post('/forgot-password', AuthController.forgotPassword);

/**
 * @route POST /api/v1/auth/reset-password
 * @desc Reset password with token
 */
router.post('/reset-password', AuthController.resetPassword);

export default router;
