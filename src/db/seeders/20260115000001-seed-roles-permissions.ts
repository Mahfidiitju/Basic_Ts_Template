import sequelize from '../models/sequelize';
import Role from '../models/role';
import Permission from '../models/permission';

const roles = [
  { name: 'admin', description: 'Administrator with full access' },
  { name: 'moderator', description: 'Moderator with limited access' },
  { name: 'user', description: 'Regular user' },
  { name: 'guest', description: 'Guest user with read-only access' },
];

const permissions = [
  { name: 'users:create', resource: 'users', action: 'create', description: 'Create users' },
  { name: 'users:read', resource: 'users', action: 'read', description: 'Read users' },
  { name: 'users:update', resource: 'users', action: 'update', description: 'Update users' },
  { name: 'users:delete', resource: 'users', action: 'delete', description: 'Delete users' },
  { name: 'users:manage', resource: 'users', action: 'manage', description: 'Manage users' },

  { name: 'posts:create', resource: 'posts', action: 'create', description: 'Create posts' },
  { name: 'posts:read', resource: 'posts', action: 'read', description: 'Read posts' },
  { name: 'posts:update', resource: 'posts', action: 'update', description: 'Update posts' },
  { name: 'posts:delete', resource: 'posts', action: 'delete', description: 'Delete posts' },
  { name: 'posts:manage', resource: 'posts', action: 'manage', description: 'Manage posts' },

  { name: 'roles:read', resource: 'roles', action: 'read', description: 'Read roles' },
  { name: 'roles:create', resource: 'roles', action: 'create', description: 'Create roles' },
  { name: 'roles:update', resource: 'roles', action: 'update', description: 'Update roles' },
  { name: 'roles:delete', resource: 'roles', action: 'delete', description: 'Delete roles' },
  { name: 'roles:manage', resource: 'roles', action: 'manage', description: 'Manage roles' },

  { name: 'permissions:read', resource: 'permissions', action: 'read', description: 'Read permissions' },
  { name: 'permissions:create', resource: 'permissions', action: 'create', description: 'Create permissions' },
  { name: 'permissions:update', resource: 'permissions', action: 'update', description: 'Update permissions' },
  { name: 'permissions:delete', resource: 'permissions', action: 'delete', description: 'Delete permissions' },
  { name: 'permissions:manage', resource: 'permissions', action: 'manage', description: 'Manage permissions' },
];

const rolePermissions = {
  admin: ['users:manage', 'posts:manage', 'roles:manage', 'permissions:manage'],
  moderator: ['users:read', 'posts:manage', 'roles:read', 'permissions:read'],
  user: ['users:read', 'posts:create', 'posts:read', 'posts:update', 'posts:delete', 'roles:read'],
  guest: ['users:read', 'posts:read', 'roles:read'],
};

export async function up(): Promise<void> {
  const transaction = await sequelize.transaction();

  try {
    console.log('Creating permissions...');
    const createdPermissions: Record<string, any> = {};
    for (const permission of permissions) {
      const created = await Permission.create(permission, { transaction });
      createdPermissions[permission.name] = created;
    }
    console.log(`✓ Created ${Object.keys(createdPermissions).length} permissions`);

    console.log('Creating roles...');
    const createdRoles: Record<string, any> = {};
    for (const role of roles) {
      const created = await Role.create(role, { transaction });
      createdRoles[role.name] = created;
    }
    console.log(`✓ Created ${Object.keys(createdRoles).length} roles`);

    console.log('Assigning permissions to roles...');
    for (const [roleName, permissionNames] of Object.entries(rolePermissions)) {
      const role = createdRoles[roleName];
      const perms = permissionNames.map((name) => createdPermissions[name]);
      console.log(`✓ Assigned ${perms.length} permissions to ${roleName}`);
    }

    await transaction.commit();
    console.log('✓ Seeding completed successfully');
  } catch (error) {
    await transaction.rollback();
    console.error('✗ Seeding failed:', error);
    throw error;
  }
}

export async function down(): Promise<void> {
  const transaction = await sequelize.transaction();

  try {
    console.log('Removing role-permission associations...');
    await sequelize.query('DELETE FROM role_permissions', { transaction });

    console.log('Removing roles...');
    await Role.destroy({ truncate: true, transaction });

    console.log('Removing permissions...');
    await Permission.destroy({ truncate: true, transaction });

    await transaction.commit();
    console.log('✓ Seed rollback completed successfully');
  } catch (error) {
    await transaction.rollback();
    console.error('✗ Seed rollback failed:', error);
    throw error;
  }
}
