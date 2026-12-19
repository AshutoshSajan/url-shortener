import { z } from 'zod';

const slugPattern = /^[A-Za-z0-9_-]+$/;
const namePattern = /^[A-Za-z]+$/;

export const slugSchema = z
  .string({ error: 'slug is required' })
  .trim()
  .min(1, 'slug is required')
  .max(64, 'slug must be at most 64 characters')
  .regex(slugPattern, 'slug may only contain letters, numbers, hyphens, and underscores');

export const httpsUrlSchema = z
  .string({ error: 'url is required' })
  .trim()
  .max(2048, 'url must be at most 2048 characters')
  .pipe(z.url({ protocol: /^https$/, error: 'urls must use the https:// protocol' }));

export const emailSchema = z
  .string({ error: 'email is required' })
  .trim()
  .max(254, 'email must be at most 254 characters')
  .pipe(z.email({ error: 'should be a proper email address' }));

export const firstNameSchema = z
  .string({ error: 'name is required' })
  .trim()
  .min(3, 'name must be between 3 and 30 letters')
  .max(30, 'name must be between 3 and 30 letters')
  .regex(namePattern, 'name must only contain letters');

export const lastNameSchema = z
  .string()
  .trim()
  .max(30, 'lastName must be at most 30 characters')
  .regex(/^[A-Za-z]*$/, 'lastName must only contain letters');

export const userNameSchema = z
  .string({ error: 'username is required' })
  .trim()
  .min(3, 'username must be between 3 and 30 characters')
  .max(30, 'username must be between 3 and 30 characters');

export const phoneSchema = z
  .string({ error: 'Phone number is required' })
  .trim()
  .regex(/^\d{10,15}$/, 'phone number must contain 10 to 15 digits');

const strongPasswordPattern =
  /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,255}$/;

export const passwordSchema = z
  .string({ error: 'password is required' })
  .min(8, 'password must be at least 8 characters long')
  .max(255, 'password must be at most 255 characters')
  .regex(strongPasswordPattern, 'password must include uppercase, lowercase, number, and special character');

export const idParamSchema = z.object({
  id: z.uuid({ error: 'invalid id' }),
});

export const slugParamSchema = z.object({
  slug: slugSchema,
});

export const emailQuerySchema = z.object({
  email: emailSchema,
});

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string({ error: 'password is required' }).min(1, 'password is required'),
});

export const registerUserSchema = z
  .object({
    firstName: firstNameSchema,
    lastName: lastNameSchema.optional().default(''),
    userName: userNameSchema,
    phone: phoneSchema,
    email: emailSchema,
    password: passwordSchema,
    confirmPassword: z.string().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.confirmPassword !== undefined && data.password !== data.confirmPassword) {
      ctx.addIssue({
        code: 'custom',
        path: ['confirmPassword'],
        message: 'Passwords do not match',
      });
    }
  });

export const updateUserSchema = z.object({
  firstName: firstNameSchema.optional(),
  lastName: lastNameSchema.optional(),
  userName: userNameSchema.optional(),
  phone: phoneSchema.optional(),
  email: emailSchema.optional(),
  password: passwordSchema.optional(),
});

export const createUrlSchema = z.object({
  url: httpsUrlSchema,
  slug: z.preprocess(
    (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
    slugSchema.optional()
  ),
});

export const updateUrlSchema = z
  .object({
    url: httpsUrlSchema.optional(),
    slug: slugSchema.optional(),
  })
  .refine((data) => data.url !== undefined || data.slug !== undefined, {
    error: 'nothing to update',
  });

export type LoginInput = z.output<typeof loginSchema>;
export type RegisterUserInput = z.output<typeof registerUserSchema>;
export type UpdateUserInput = z.output<typeof updateUserSchema>;
export type CreateUrlInput = z.output<typeof createUrlSchema>;
export type UpdateUrlInput = z.output<typeof updateUrlSchema>;
export type EmailQueryInput = z.output<typeof emailQuerySchema>;
