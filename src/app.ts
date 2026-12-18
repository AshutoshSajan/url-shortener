import './config/env.js';
import path from 'node:path';
import chalk from 'chalk';
import SequelizeStoreFactory from 'connect-session-sequelize';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import session from 'express-session';
import createError from 'http-errors';
import morgan from 'morgan';
import sequelize from './config/database.js';
import urlController from './controllers/urlsController.js';
import { validate } from './middleware/validate.js';
import apiRouter from './routes/index.js';
import { getProjectRoot } from './utils/paths.js';
import { slugParamSchema } from './validation/schemas.js';

const SequelizeStore = SequelizeStoreFactory(session.Store);
const projectRoot = getProjectRoot();
const isProduction = process.env.NODE_ENV === 'production';
const sessionSecret =
  process.env.SESSION_SECRET || (isProduction ? '' : 'dev-only-session-secret');

if (!sessionSecret) {
  throw new Error(chalk.red.bold('SESSION_SECRET is required in production'));
}

const app = express();

app.disable('x-powered-by');
app.set('trust proxy', 1);

app.use(
  session({
    secret: sessionSecret,
    store: new SequelizeStore({
      db: sequelize,
    }),
    resave: false,
    saveUninitialized: false,
    proxy: true,
    cookie: {
      secure: isProduction,
      httpOnly: true,
      sameSite: 'lax',
    },
  })
);

app.use(morgan(isProduction ? 'combined' : 'dev'));
app.use(express.json({ limit: '10kb' }));
app.use(express.urlencoded({ extended: false, limit: '10kb' }));

const clientDistDirectory = path.join(projectRoot, 'dist', 'client');
if (isProduction) {
  app.use(express.static(clientDistDirectory));
}

app.get('/health', (_req, res) => {
  res.status(200).json({ status: 'ok' });
});

const clientIndexFile = path.join(
  projectRoot,
  isProduction ? path.join('dist', 'client', 'index.html') : 'index.html'
);

const clientRoutes = ['/', '/shorten', '/login', '/register'];

app.get(clientRoutes, (_req, res) => {
  res.sendFile(clientIndexFile);
});

app.use('/api/v1', apiRouter);
app.use('/api/v1', (_req, res) => {
  res.status(404).json({ success: false, msg: 'Not Found' });
});

app.get(
  '/:slug',
  validate(slugParamSchema, {
    source: 'params',
    onInvalid: (res) => {
      res.status(404).send('URL not found');
    },
  }),
  urlController.getUrlBySlug
);

app.get('/*splat', (_req, res) => {
  res.redirect('/');
});

// catch 404 and forward to error handler
app.use((_req, _res, next) => {
  next(createError(404));
});

export function errorHandler(
  err: unknown,
  req: Request,
  res: Response,
  _next: NextFunction
): void {
  const error = err as { status?: number; statusCode?: number; message?: string; stack?: string };
  const status = error.status ?? error.statusCode ?? 500;
  const isDevelopment = req.app.get('env') === 'development';

  // Only expose detailed error information in development.
  let message: string;
  if (isDevelopment) {
    message = error.message ?? 'Internal Server Error';
  } else if (status === 404) {
    message = 'Not Found';
  } else if (status >= 500) {
    message = 'Internal Server Error';
  } else {
    message = 'Request failed';
  }

  const body = isDevelopment
    ? { success: false, msg: message, error: error.message, stack: error.stack }
    : { success: false, msg: message };

  res.status(status).json(body);
}

// error handler
app.use(errorHandler);

export default app;
