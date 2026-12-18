import sequelize from '../config/database.js';
import Store from './Store.js';
import Url from './Url.js';
import User from './User.js';

User.hasOne(Store);
Store.belongsTo(User);

Store.hasMany(Url);
Url.belongsTo(Store);

export { sequelize, Store, Url, User };
