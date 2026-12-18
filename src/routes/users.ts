import { Router } from 'express';
import type { Response } from 'express';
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

function renderLoginError(res: Response, message: string): void {
  res.status(400).render('login', { msg: '', err: message });
}

function renderRegisterError(res: Response, message: string): void {
  res.status(400).render('register', { msg: '', err: message });
}

router.get('/', userController.getAllUsers);
router.get('/login', userController.getLoginForm);
router.post('/login', validate(loginSchema, { onInvalid: renderLoginError }), userController.loginUser);
router.get('/register', userController.getRegisterUserForm);
router.post(
  '/register',
  validate(registerUserSchema, { onInvalid: renderRegisterError }),
  userController.registerUser
);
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
  validate(updateUserSchema, { onInvalid: renderRegisterError }),
  userController.updateUser
);
router.delete(
  '/:id',
  validate(idParamSchema, { source: 'params' }),
  userController.deleteUser
);

export default router;
