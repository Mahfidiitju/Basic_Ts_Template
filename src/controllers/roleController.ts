import { Request, Response } from 'express';
import { StatusCodes } from 'http-status-codes';
import winston from 'winston';
import { Role } from '../db/models/role';
import { Permission } from '../db/models/permission';
import { User } from '../db/models/user';
import { clearUserPermissionCache } from '../middlewares/rbac';

const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || 'info',
  format: winston.format.json(),
  transports: [new winston.transports.Console()],
});

export class RoleController {
  /**
   * Get all roles with pagination
   */
  static async index(req: Request, res: Response): Promise<void> {
    try {
      const page = parseInt(req.query.page as string) || 1;
      const limit = parseInt(req.query.limit as string) || 10;
      const offset = (page - 1) * limit;

      const { count, rows } = await Role.findAndCountAll({
        include: [
          {
            model: Permission,
            as: 'permissions',
            attributes: ['id', 'name', 'resource', 'action'],
            through: { attributes: [] },
          },
        ],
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
      logger.error('Get roles error:', error);
      res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({
        success: false,
        error: 'Failed to fetch roles',
      });
    }
  }

  /**
   * Get single role by ID
   */
  static async show(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;

      const role = await Role.findByPk(id, {
        include: [
          {
            model: Permission,
            as: 'permissions',
            attributes: ['id', 'name', 'resource', 'action', 'description'],
            through: { attributes: [] },
          },
        ],
      });

      if (!role) {
        res.status(StatusCodes.NOT_FOUND).json({
          success: false,
          error: 'Role not found',
        });
        return;
      }

      res.status(StatusCodes.OK).json({
        success: true,
        data: role,
      });
    } catch (error) {
      logger.error('Get role error:', error);
      res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({
        success: false,
        error: 'Failed to fetch role',
      });
    }
  }

  /**
   * Create new role
   */
  static async store(req: Request, res: Response): Promise<void> {
    try {
      const { name, description } = req.body;

      if (!name) {
        res.status(StatusCodes.BAD_REQUEST).json({
          success: false,
          error: 'Role name is required',
        });
        return;
      }

      const existingRole = await Role.findOne({ where: { name } });
      if (existingRole) {
        res.status(StatusCodes.CONFLICT).json({
          success: false,
          error: 'Role already exists',
        });
        return;
      }

      const role = await Role.create({
        name,
        description: description || '',
      });

      logger.info(`Role created: ${name}`);

      res.status(StatusCodes.CREATED).json({
        success: true,
        message: 'Role created successfully',
        data: role,
      });
    } catch (error) {
      logger.error('Create role error:', error);
      res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({
        success: false,
        error: 'Failed to create role',
      });
    }
  }

  /**
   * Update role
   */
  static async update(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const { name, description } = req.body;

      const role = await Role.findByPk(id);
      if (!role) {
        res.status(StatusCodes.NOT_FOUND).json({
          success: false,
          error: 'Role not found',
        });
        return;
      }

      if (name && name !== role.name) {
        const existingRole = await Role.findOne({ where: { name } });
        if (existingRole) {
          res.status(StatusCodes.CONFLICT).json({
            success: false,
            error: 'Role name already in use',
          });
          return;
        }
      }

      await role.update({
        name: name || role.name,
        description: description !== undefined ? description : role.description,
      });

      // Clear cache for all users with this role
      const users = await User.findAll({ where: { role_id: id } });
      for (const user of users) {
        await clearUserPermissionCache(user.id.toString());
      }

      const updatedRole = await Role.findByPk(id, {
        include: [
          {
            model: Permission,
            as: 'permissions',
            attributes: ['id', 'name', 'resource', 'action'],
            through: { attributes: [] },
          },
        ],
      });

      logger.info(`Role updated: ${id}`);

      res.status(StatusCodes.OK).json({
        success: true,
        message: 'Role updated successfully',
        data: updatedRole,
      });
    } catch (error) {
      logger.error('Update role error:', error);
      res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({
        success: false,
        error: 'Failed to update role',
      });
    }
  }

  /**
   * Delete role
   */
  static async destroy(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;

      const role = await Role.findByPk(id);
      if (!role) {
        res.status(StatusCodes.NOT_FOUND).json({
          success: false,
          error: 'Role not found',
        });
        return;
      }

      // Check if any users are assigned to this role
      const userCount = await User.count({ where: { role_id: id } });
      if (userCount > 0) {
        res.status(StatusCodes.BAD_REQUEST).json({
          success: false,
          error: `Cannot delete role. ${userCount} users are assigned to this role.`,
        });
        return;
      }

      await role.destroy();

      logger.info(`Role deleted: ${id}`);

      res.status(StatusCodes.OK).json({
        success: true,
        message: 'Role deleted successfully',
      });
    } catch (error) {
      logger.error('Delete role error:', error);
      res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({
        success: false,
        error: 'Failed to delete role',
      });
    }
  }

  /**
   * Assign permission to role
   */
  static async assignPermission(req: Request, res: Response): Promise<void> {
    try {
      const { roleId } = req.params;
      const { permissionId } = req.body;

      if (!permissionId) {
        res.status(StatusCodes.BAD_REQUEST).json({
          success: false,
          error: 'Permission ID is required',
        });
        return;
      }

      const role = await Role.findByPk(roleId);
      if (!role) {
        res.status(StatusCodes.NOT_FOUND).json({
          success: false,
          error: 'Role not found',
        });
        return;
      }

      const permission = await Permission.findByPk(permissionId);
      if (!permission) {
        res.status(StatusCodes.NOT_FOUND).json({
          success: false,
          error: 'Permission not found',
        });
        return;
      }

      await role.addPermission(permission);

      // Clear cache for all users with this role
      const users = await User.findAll({ where: { role_id: roleId } });
      for (const user of users) {
        await clearUserPermissionCache(user.id.toString());
      }

      logger.info(`Permission ${permissionId} assigned to role ${roleId}`);

      res.status(StatusCodes.OK).json({
        success: true,
        message: 'Permission assigned to role successfully',
      });
    } catch (error) {
      logger.error('Assign permission error:', error);
      res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({
        success: false,
        error: 'Failed to assign permission',
      });
    }
  }

  /**
   * Remove permission from role
   */
  static async removePermission(req: Request, res: Response): Promise<void> {
    try {
      const { roleId } = req.params;
      const { permissionId } = req.body;

      if (!permissionId) {
        res.status(StatusCodes.BAD_REQUEST).json({
          success: false,
          error: 'Permission ID is required',
        });
        return;
      }

      const role = await Role.findByPk(roleId);
      if (!role) {
        res.status(StatusCodes.NOT_FOUND).json({
          success: false,
          error: 'Role not found',
        });
        return;
      }

      const permission = await Permission.findByPk(permissionId);
      if (!permission) {
        res.status(StatusCodes.NOT_FOUND).json({
          success: false,
          error: 'Permission not found',
        });
        return;
      }

      await role.removePermission(permission);

      // Clear cache for all users with this role
      const users = await User.findAll({ where: { role_id: roleId } });
      for (const user of users) {
        await clearUserPermissionCache(user.id.toString());
      }

      logger.info(`Permission ${permissionId} removed from role ${roleId}`);

      res.status(StatusCodes.OK).json({
        success: true,
        message: 'Permission removed from role successfully',
      });
    } catch (error) {
      logger.error('Remove permission error:', error);
      res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({
        success: false,
        error: 'Failed to remove permission',
      });
    }
  }
}

export default RoleController;
