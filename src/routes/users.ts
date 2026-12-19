import { Router } from 'express';
import userController from '../controllers/usersController.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  emailQuerySchema,
  idParamSchema,
  loginSchema,
  registerUserSchema,
  updateUserSchema,
} from '../validation/schemas.js';

const router = Router();

router.get('/', requireAuth, userController.getAllUsers);
router.get('/me', requireAuth, userController.getCurrentUser);
router.post('/login', validate(loginSchema), userController.loginUser);
router.post('/logout', userController.logoutUser);
router.post('/register', validate(registerUserSchema), userController.registerUser);
router.get(
  '/by-email',
  requireAuth,
  validate(emailQuerySchema, { source: 'query' }),
  userController.getUserByEmail
);
router.get(
  '/:id',
  requireAuth,
  validate(idParamSchema, { source: 'params' }),
  userController.getUser
);
router.put(
  '/:id',
  requireAuth,
  validate(idParamSchema, { source: 'params' }),
  validate(updateUserSchema),
  userController.updateUser
);
router.delete(
  '/:id',
  requireAuth,
  validate(idParamSchema, { source: 'params' }),
  userController.deleteUser
);

export default router;
