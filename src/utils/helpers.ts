import { randomBytes } from 'node:crypto';
import bcrypt from 'bcrypt';
import chalk from 'chalk';
import { ValidationError } from 'sequelize';

export function generateSlug(): string {
  return randomBytes(6).toString('base64url');
}

export function getErrorMessage(error: unknown): string {
  if (error instanceof ValidationError && error.errors.length > 0) {
    return error.errors.map((item) => item.message).join('; ');
  }

  return error instanceof Error ? error.message : String(error);
}

export function getRouteParam(value: string | string[] | undefined): string {
  return Array.isArray(value) ? (value[0] ?? '') : (value ?? '');
}

export async function validPassword(password: string, hash: string): Promise<boolean> {
  try {
    return await bcrypt.compare(password, hash);
  } catch (error) {
    console.error(chalk.red.bold('password matching error'), getErrorMessage(error));
    throw error;
  }
}
