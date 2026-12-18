import type { NextFunction, Request, Response } from 'express';
import type { ZodError, ZodType } from 'zod';

export type ValidationSource = 'body' | 'params' | 'query';

export interface ValidationIssue {
  path: string;
  message: string;
}

export interface ValidateOptions {
  source?: ValidationSource;
  onInvalid?: (res: Response, message: string, issues: ValidationIssue[]) => void;
}

export function formatValidationError(error: ZodError): {
  message: string;
  issues: ValidationIssue[];
} {
  const issues = error.issues.map((issue) => ({
    path: issue.path.map(String).join('.'),
    message: issue.message,
  }));
  const message = issues
    .map(({ path, message }) => (path ? `${path}: ${message}` : message))
    .join('; ');

  return { message, issues };
}

export function validate<T>(schema: ZodType<T>, options: ValidateOptions = {}) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const source = options.source ?? 'body';
    const result = schema.safeParse(req[source]);

    if (!result.success) {
      const { message, issues } = formatValidationError(result.error);

      if (options.onInvalid) {
        options.onInvalid(res, message, issues);
      } else {
        res.status(400).json({ success: false, msg: message, errors: issues });
      }
      return;
    }

    req.validated = result.data;
    next();
  };
}
