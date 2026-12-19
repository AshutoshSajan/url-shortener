import { Router } from 'express';
import storeController from '../controllers/storesController.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { idParamSchema } from '../validation/schemas.js';

const router = Router();

router.use(requireAuth);

router.get('/', storeController.getStores);
router.post('/', storeController.createStore);
router.put('/', storeController.updateStore);
router.delete('/', storeController.deleteStore);
router.get(
  '/:id',
  validate(idParamSchema, { source: 'params' }),
  storeController.getStoreById
);

export default router;
