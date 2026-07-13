import { QueryInterface, DataTypes } from 'sequelize';

export async function up(queryInterface: QueryInterface): Promise<void> {
  // Create roles table
  await queryInterface.createTable('roles', {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },
    name: {
      type: DataTypes.STRING,
      allowNull: false,
      unique: true,
    },
    description: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    created_at: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },
    updated_at: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },
  });

  // Create permissions table
  await queryInterface.createTable('permissions', {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },
    name: {
      type: DataTypes.STRING,
      allowNull: false,
      unique: true,
    },
    description: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    resource: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    action: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    created_at: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },
    updated_at: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },
  });

  // Create role_permissions junction table
  await queryInterface.createTable('role_permissions', {
    role_id: {
      type: DataTypes.INTEGER,
      references: {
        model: 'roles',
        key: 'id',
      },
      onDelete: 'CASCADE',
      allowNull: false,
      primaryKey: true,
    },
    permission_id: {
      type: DataTypes.INTEGER,
      references: {
        model: 'permissions',
        key: 'id',
      },
      onDelete: 'CASCADE',
      allowNull: false,
      primaryKey: true,
    },
    created_at: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },
  });

  // Add role_id to users table
  await queryInterface.addColumn('users', 'role_id', {
    type: DataTypes.INTEGER,
    references: {
      model: 'roles',
      key: 'id',
    },
    onDelete: 'SET NULL',
    allowNull: true,
  });

  // Create indexes
  await queryInterface.addIndex('roles', ['name']);
  await queryInterface.addIndex('permissions', ['resource', 'action']);
  await queryInterface.addIndex('role_permissions', ['role_id']);
  await queryInterface.addIndex('role_permissions', ['permission_id']);
  await queryInterface.addIndex('users', ['role_id']);
}

export async function down(queryInterface: QueryInterface): Promise<void> {
  // Remove roleId from users
  await queryInterface.removeColumn('users', 'role_id');

  // Drop tables
  await queryInterface.dropTable('role_permissions');
  await queryInterface.dropTable('permissions');
  await queryInterface.dropTable('roles');
}
