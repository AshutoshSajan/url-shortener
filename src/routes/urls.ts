import { Router } from 'express';
import type { Response } from 'express';
import urlController from '../controllers/urlsController.js';
import { validate } from '../middleware/validate.js';
import {
  createUrlSchema,
  idParamSchema,
  slugParamSchema,
  updateUrlSchema,
} from '../validation/schemas.js';

const router = Router();

function renderHomeError(res: Response, message: string): void {
  res.status(400).render('home', { msg: '', err: message });
}

router.get(
  '/:slug',
  validate(slugParamSchema, { source: 'params' }),
  urlController.getUrlBySlug
);
router.post('/', validate(createUrlSchema, { onInvalid: renderHomeError }), urlController.createUrl);
router.put(
  '/update/:id',
  validate(idParamSchema, { source: 'params' }),
  validate(updateUrlSchema),
  urlController.updateUrl
);
router.delete(
  '/:id',
  validate(idParamSchema, { source: 'params' }),
  urlController.deleteUrl
);

export default router;
