import {
  CreationOptional,
  InferAttributes,
  InferCreationAttributes,
  Model,
} from 'sequelize';
import sequelize from './sequelize';

class User extends Model<
  InferAttributes<User>,
  InferCreationAttributes<User>
> {
  declare id: CreationOptional<number>;
  declare name: string;
  declare email: string;
  declare phone : string;
  declare password : string;
 }
User.init({
  id: {
    type: 'INTEGER',
    autoIncrement: true,
    primaryKey: true,
  },
  name: {
    type: 'STRING',
    allowNull: false,
  },
  email: {
    type: 'STRING',
    allowNull: false,
  },
  phone: {
    type: 'STRING',
    allowNull: false,
  },
  password: {
    type: 'STRING',
    allowNull: false,
  }
}, {
  tableName: 'users',
  sequelize: sequelize,
  timestamps: true,
  underscored: true
});

export default User;
