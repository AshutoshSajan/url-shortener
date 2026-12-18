import bcrypt from 'bcrypt';
import { DataTypes, Model } from 'sequelize';
import type { CreationOptional, InferAttributes, InferCreationAttributes } from 'sequelize';
import sequelize from '../config/database.js';

export default class User extends Model<InferAttributes<User>, InferCreationAttributes<User>> {
  declare id: CreationOptional<string>;
  declare firstName: string;
  declare lastName: CreationOptional<string | null>;
  declare userName: string;
  declare email: string;
  declare password: string;
  declare isAdmin: CreationOptional<boolean>;
  declare phone: string | number;
  declare createdAt: CreationOptional<Date>;
  declare updatedAt: CreationOptional<Date>;
}

export async function beforeCreate(user: User): Promise<void> {
  if (process.env.ADMIN_EMAIL && user.email === process.env.ADMIN_EMAIL) {
    user.isAdmin = true;
  }
  user.password = await bcrypt.hash(user.password, 10);
}

export async function beforeUpdate(user: User): Promise<void> {
  if (user.changed('password') && user.password) {
    user.password = await bcrypt.hash(user.password, 10);
  }
}

User.init(
  {
    id: {
      type: DataTypes.UUID,
      primaryKey: true,
      allowNull: false,
      defaultValue: DataTypes.UUIDV4,
    },
    firstName: {
      type: DataTypes.STRING,
      allowNull: false,
      validate: {
        notEmpty: {
          msg: 'name is required',
        },
        len: {
          args: [3, 30],
          msg: 'name must be between 3 and 30 letters',
        },
        isAlpha: {
          msg: 'name must only contain letters',
        },
      },
    },
    lastName: {
      type: DataTypes.STRING,
    },
    userName: {
      type: DataTypes.STRING(30),
      unique: {
        name: 'users_user_name_unique',
        msg: 'Username already in use!',
      },
      allowNull: false,
      validate: {
        notEmpty: {
          msg: 'username is required',
        },
        len: {
          args: [3, 30],
          msg: 'username must be between 3 and 30 characters',
        },
      },
    },
    email: {
      type: DataTypes.STRING,
      unique: {
        name: 'users_email_unique',
        msg: 'Email address already in use!',
      },
      allowNull: false,
      validate: {
        notEmpty: {
          msg: 'email is required',
        },
        isEmail: {
          msg: 'should be a proper email address',
        },
      },
    },
    password: {
      type: DataTypes.STRING,
      allowNull: false,
      validate: {
        notEmpty: {
          msg: 'password is required',
        },
        len: {
          args: [8, 255],
          msg: 'password must be at least 8 characters long',
        },
        is: {
          args: /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,255}$/,
          msg: 'password must include uppercase, lowercase, number, and special character',
        },
      },
    },
    isAdmin: {
      type: DataTypes.BOOLEAN,
      defaultValue: false,
    },
    phone: {
      type: DataTypes.BIGINT,
      allowNull: false,
      validate: {
        notEmpty: {
          msg: 'Phone number is required',
        },
        min: {
          args: [10],
          msg: 'Phone number must be at least 10 characters long',
        },
      },
    },
    createdAt: DataTypes.DATE,
    updatedAt: DataTypes.DATE,
  },
  {
    sequelize,
    modelName: 'User',
    hooks: {
      beforeCreate,
      beforeUpdate,
    },
  }
);
