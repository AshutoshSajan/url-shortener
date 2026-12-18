import { Router } from 'express';
import userController from '../controllers/usersController.js';
import { validate } from '../middleware/validate.js';
import {
  emailQuerySchema,
  idParamSchema,
  loginSchema,
  registerUserSchema,
  updateUserSchema,
} from '../validation/schemas.js';

const router = Router();

router.get('/', userController.getAllUsers);
router.post('/login', validate(loginSchema), userController.loginUser);
router.post('/register', validate(registerUserSchema), userController.registerUser);
router.get(
  '/by-email',
  validate(emailQuerySchema, { source: 'query' }),
  userController.getUserByEmail
);
router.get(
  '/:id',
  validate(idParamSchema, { source: 'params' }),
  userController.getUser
);
router.put(
  '/:id',
  validate(idParamSchema, { source: 'params' }),
  validate(updateUserSchema),
  userController.updateUser
);
router.delete(
  '/:id',
  validate(idParamSchema, { source: 'params' }),
  userController.deleteUser
);

export default router;
