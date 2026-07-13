import { Router } from 'express';
import UserController from '../controllers/userController';
import { loadUserPermissions, authorize, checkRole } from '../middlewares/rbac';

const router = Router();

/**
 * @route GET /api/v1/users
 * @desc Get all users with pagination
 * @access Admin, Moderator
 */
router.get('/', loadUserPermissions, authorize('users:read'), UserController.index);

/**
 * @route GET /api/v1/users/:id
 * @desc Get single user by ID
 * @access Admin, Owner
 */
router.get('/:id', loadUserPermissions, UserController.show);

/**
 * @route POST /api/v1/users
 * @desc Create new user
 * @access Admin
 */
router.post('/', loadUserPermissions, authorize('users:create'), UserController.store);

/**
 * @route PUT /api/v1/users/:id
 * @desc Update user
 * @access Admin, Owner
 */
router.put('/:id', loadUserPermissions, authorize('users:update'), UserController.update);

/**
 * @route DELETE /api/v1/users/:id
 * @desc Delete user
 * @access Admin
 */
router.delete('/:id', loadUserPermissions, authorize('users:delete'), UserController.destroy);

/**
 * @route POST /api/v1/users/:id/assign-role
 * @desc Assign role to user
 * @access Admin
 */
router.post('/:id/assign-role', loadUserPermissions, checkRole('admin'), UserController.assignRole);

/**
 * @route POST /api/v1/users/change-password
 * @desc Change current user password
 * @access Authenticated
 */
router.post('/change-password', loadUserPermissions, UserController.changePassword);

export default router;
