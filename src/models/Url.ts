import { DataTypes, Model } from 'sequelize';
import type { CreationOptional, InferAttributes, InferCreationAttributes } from 'sequelize';
import sequelize from '../config/database.js';

export default class Url extends Model<InferAttributes<Url>, InferCreationAttributes<Url>> {
  declare id: CreationOptional<string>;
  declare url: string;
  declare slug: string;
  declare createdAt: CreationOptional<Date>;
  declare updatedAt: CreationOptional<Date>;
}

Url.init(
  {
    id: {
      type: DataTypes.UUID,
      primaryKey: true,
      allowNull: false,
      defaultValue: DataTypes.UUIDV4,
    },
    url: {
      type: DataTypes.STRING,
      allowNull: false,
      unique: {
        name: 'urls_url_unique',
        msg: 'Url already in use!',
      },
      validate: {
        notEmpty: {
          msg: 'url is required!',
        },
      },
    },
    slug: {
      type: DataTypes.STRING,
      allowNull: false,
      unique: {
        name: 'urls_slug_unique',
        msg: 'slug already in use!',
      },
      validate: {
        notEmpty: {
          msg: 'slug is required!',
        },
      },
    },
    createdAt: DataTypes.DATE,
    updatedAt: DataTypes.DATE,
  },
  {
    sequelize,
    modelName: 'Url',
  }
);
