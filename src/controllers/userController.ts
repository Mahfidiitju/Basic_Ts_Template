import { Request, Response } from 'express';
import { StatusCodes } from 'http-status-codes';
import winston from 'winston';
import bcrypt from 'bcryptjs';
import { User } from '../db/models/user';
import { Role } from '../db/models/role';
import { clearUserPermissionCache } from '../middlewares/rbac';

const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || 'info',
  format: winston.format.json(),
  transports: [new winston.transports.Console()],
});

export class UserController {
  /**
   * Get all users with pagination
   */
  static async index(req: Request, res: Response): Promise<void> {
    try {
      const page = parseInt(req.query.page as string) || 1;
      const limit = parseInt(req.query.limit as string) || 10;
      const offset = (page - 1) * limit;

      const { count, rows } = await User.findAndCountAll({
        include: [{ model: Role, as: 'role', attributes: ['id', 'name'] }],
        attributes: { exclude: ['password'] },
        limit,
        offset,
        order: [['created_at', 'DESC']],
      });

      res.status(StatusCodes.OK).json({
        success: true,
        data: rows,
        pagination: {
          total: count,
          pages: Math.ceil(count / limit),
          currentPage: page,
          limit,
        },
      });
    } catch (error) {
      logger.error('Get users error:', error);
      res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({
        success: false,
        error: 'Failed to fetch users',
      });
    }
  }

  /**
   * Get single user by ID
   */
  static async show(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;

      const user = await User.findByPk(id, {
        include: [{ model: Role, as: 'role', attributes: ['id', 'name', 'description'] }],
        attributes: { exclude: ['password'] },
      });

      if (!user) {
        res.status(StatusCodes.NOT_FOUND).json({
          success: false,
          error: 'User not found',
        });
        return;
      }

      res.status(StatusCodes.OK).json({
        success: true,
        data: user,
      });
    } catch (error) {
      logger.error('Get user error:', error);
      res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({
        success: false,
        error: 'Failed to fetch user',
      });
    }
  }

  /**
   * Create new user
   */
  static async store(req: Request, res: Response): Promise<void> {
    try {
      const { email, password, name, role_id } = req.body;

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

      const user = await User.create({
        email,
        password: hashedPassword,
        name,
        email_verified_at: new Date(),
        role_id: role_id || 3, // Default to 'user' role
      });

      const createdUser = await User.findByPk(user.id, {
        include: [{ model: Role, as: 'role' }],
        attributes: { exclude: ['password'] },
      });

      logger.info(`User created: ${email}`);

      res.status(StatusCodes.CREATED).json({
        success: true,
        message: 'User created successfully',
        data: createdUser,
      });
    } catch (error) {
      logger.error('Create user error:', error);
      res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({
        success: false,
        error: 'Failed to create user',
      });
    }
  }

  /**
   * Update user
   */
  static async update(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const { email, name, role_id } = req.body;

      const user = await User.findByPk(id);
      if (!user) {
        res.status(StatusCodes.NOT_FOUND).json({
          success: false,
          error: 'User not found',
        });
        return;
      }

      if (email && email !== user.email) {
        const existingUser = await User.findOne({ where: { email } });
        if (existingUser) {
          res.status(StatusCodes.CONFLICT).json({
            success: false,
            error: 'Email already in use',
          });
          return;
        }
      }

      await user.update({
        email: email || user.email,
        name: name || user.name,
        role_id: role_id !== undefined ? role_id : user.role_id,
      });

      const updatedUser = await User.findByPk(id, {
        include: [{ model: Role, as: 'role' }],
        attributes: { exclude: ['password'] },
      });

      // Clear permission cache
      await clearUserPermissionCache(id);

      logger.info(`User updated: ${id}`);

      res.status(StatusCodes.OK).json({
        success: true,
        message: 'User updated successfully',
        data: updatedUser,
      });
    } catch (error) {
      logger.error('Update user error:', error);
      res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({
        success: false,
        error: 'Failed to update user',
      });
    }
  }

  /**
   * Delete user
   */
  static async destroy(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;

      const user = await User.findByPk(id);
      if (!user) {
        res.status(StatusCodes.NOT_FOUND).json({
          success: false,
          error: 'User not found',
        });
        return;
      }

      await user.destroy();

      // Clear permission cache
      await clearUserPermissionCache(id);

      logger.info(`User deleted: ${id}`);

      res.status(StatusCodes.OK).json({
        success: true,
        message: 'User deleted successfully',
      });
    } catch (error) {
      logger.error('Delete user error:', error);
      res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({
        success: false,
        error: 'Failed to delete user',
      });
    }
  }

  /**
   * Assign role to user
   */
  static async assignRole(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const { role_id } = req.body;

      if (!role_id) {
        res.status(StatusCodes.BAD_REQUEST).json({
          success: false,
          error: 'Role ID is required',
        });
        return;
      }

      const user = await User.findByPk(id);
      if (!user) {
        res.status(StatusCodes.NOT_FOUND).json({
          success: false,
          error: 'User not found',
        });
        return;
      }

      const role = await Role.findByPk(role_id);
      if (!role) {
        res.status(StatusCodes.NOT_FOUND).json({
          success: false,
          error: 'Role not found',
        });
        return;
      }

      await user.update({ role_id });

      // Clear permission cache
      await clearUserPermissionCache(id);

      const updatedUser = await User.findByPk(id, {
        include: [{ model: Role, as: 'role' }],
        attributes: { exclude: ['password'] },
      });

      logger.info(`Role assigned to user ${id}: ${role.name}`);

      res.status(StatusCodes.OK).json({
        success: true,
        message: 'Role assigned successfully',
        data: updatedUser,
      });
    } catch (error) {
      logger.error('Assign role error:', error);
      res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({
        success: false,
        error: 'Failed to assign role',
      });
    }
  }

  /**
   * Change password
   */
  static async changePassword(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.user?.id;
      const { currentPassword, newPassword, confirmPassword } = req.body;

      if (!currentPassword || !newPassword || !confirmPassword) {
        res.status(StatusCodes.BAD_REQUEST).json({
          success: false,
          error: 'All password fields are required',
        });
        return;
      }

      if (newPassword !== confirmPassword) {
        res.status(StatusCodes.BAD_REQUEST).json({
          success: false,
          error: 'New passwords do not match',
        });
        return;
      }

      const user = await User.findByPk(userId);
      if (!user) {
        res.status(StatusCodes.NOT_FOUND).json({
          success: false,
          error: 'User not found',
        });
        return;
      }

      const isPasswordValid = await bcrypt.compare(currentPassword, user.password);
      if (!isPasswordValid) {
        res.status(StatusCodes.UNAUTHORIZED).json({
          success: false,
          error: 'Current password is incorrect',
        });
        return;
      }

      const hashedPassword = await bcrypt.hash(newPassword, 10);
      await user.update({ password: hashedPassword });

      logger.info(`Password changed for user ${userId}`);

      res.status(StatusCodes.OK).json({
        success: true,
        message: 'Password changed successfully',
      });
    } catch (error) {
      logger.error('Change password error:', error);
      res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({
        success: false,
        error: 'Failed to change password',
      });
    }
  }
}

export default UserController;
