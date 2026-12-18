import chalk from 'chalk';
import { sequelize, Store, User } from './models/index.js';
import { getErrorMessage } from './utils/helpers.js';

export interface AdminSeed {
  firstName: string;
  lastName: string;
  userName: string;
  phone: string;
  email: string;
  password: string;
}

function envOrDefault(value: string | undefined, fallback: string): string {
  return value?.trim() || fallback;
}

export function parseAdminSeed(): AdminSeed | null {
  if (process.env.ADMIN_USER) {
    try {
      const parsed = JSON.parse(process.env.ADMIN_USER) as Partial<AdminSeed> & {
        pass?: string;
      };
      const password = parsed.password || parsed.pass;

      if (parsed.email && password) {
        return {
          firstName: parsed.firstName || 'Admin',
          lastName: parsed.lastName || 'User',
          userName: parsed.userName || 'admin',
          phone: parsed.phone || '1000000000',
          email: parsed.email,
          password,
        };
      }
    } catch (error) {
      console.warn(chalk.yellow(`Could not parse ADMIN_USER: ${getErrorMessage(error)}`));
    }
  }

  const email = process.env.ADMIN_EMAIL?.trim();
  const password = process.env.ADMIN_PASS;

  if (!email || !password) {
    return null;
  }

  return {
    firstName: envOrDefault(process.env.ADMIN_NAME, 'Admin'),
    lastName: envOrDefault(process.env.ADMIN_LAST_NAME, 'User'),
    userName: envOrDefault(process.env.ADMIN_USERNAME, 'admin'),
    phone: envOrDefault(process.env.ADMIN_PHONE, '1000000000'),
    email,
    password,
  };
}

export async function initializeDatabase(): Promise<void> {
  await sequelize.sync({ logging: false });
  console.log(chalk.green.bold('Connection to database is established successfully...'));

  const admin = parseAdminSeed();

  if (!admin) {
    console.log(
      chalk.yellow(
        'No admin user configured (set ADMIN_USER or ADMIN_EMAIL/ADMIN_PASS); skipping admin seed.'
      )
    );
    return;
  }

  const [user, created] = await User.findOrCreate({
    where: { email: admin.email },
    defaults: { ...admin, isAdmin: true },
  });

  if (created) {
    console.log(chalk.blue.bold('Admin user created...'));
  }

  const [store, storeCreated] = await Store.findOrCreate({
    where: { UserId: user.id },
    defaults: { UserId: user.id },
  });

  if (storeCreated) {
    console.log(chalk.blue.bold(`Store created for admin user: ${store.id}`));
  }
}
