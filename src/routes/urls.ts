import { Router } from 'express';
import urlController from '../controllers/urlsController.js';
import { validate } from '../middleware/validate.js';
import {
  createUrlSchema,
  idParamSchema,
  slugParamSchema,
  updateUrlSchema,
} from '../validation/schemas.js';

const router = Router();

router.get(
  '/:slug',
  validate(slugParamSchema, { source: 'params' }),
  urlController.getUrlBySlug
);
router.post('/', validate(createUrlSchema), urlController.createUrl);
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
