import type { Request, Response } from 'express';
import { User } from '../models/index.js';
import { getErrorMessage, getRouteParam, validPassword } from '../utils/helpers.js';
import type {
  EmailQueryInput,
  LoginInput,
  RegisterUserInput,
  UpdateUserInput,
} from '../validation/schemas.js';

export default {
  getAllUsers: async (_req: Request, res: Response): Promise<void> => {
    try {
      const users = await User.findAll({ attributes: { exclude: ['password'] } });
      res.status(200).json({ success: true, users });
    } catch (error) {
      res.status(500).json({ success: false, err: getErrorMessage(error), msg: 'server error' });
    }
  },

  getUserByEmail: async (req: Request, res: Response): Promise<void> => {
    try {
      const { email } = req.validated as EmailQueryInput;
      const user = await User.findOne({
        where: { email },
        attributes: { exclude: ['password'] },
      });

      if (!user) {
        res.status(404).json({ success: false, msg: 'user not found' });
        return;
      }

      res.status(200).json(user);
    } catch (error) {
      res.status(500).json({ success: false, err: getErrorMessage(error), msg: 'server error' });
    }
  },

  getUser: async (req: Request, res: Response): Promise<void> => {
    try {
      const user = await User.findByPk(getRouteParam(req.params.id), {
        attributes: { exclude: ['password'] },
      });

      if (!user) {
        res.status(404).json({ success: false, msg: 'user not found' });
        return;
      }

      res.status(200).json(user);
    } catch (error) {
      res.status(500).json({ success: false, err: getErrorMessage(error), msg: 'server error' });
    }
  },

  getLoginForm: (_req: Request, res: Response): void => {
    res.render('login', { msg: '', err: '' });
  },

  getRegisterUserForm: (_req: Request, res: Response): void => {
    res.render('register', { msg: '', err: '' });
  },

  loginUser: async (req: Request, res: Response): Promise<void> => {
    try {
      const { email, password } = req.validated as LoginInput;
      const user = await User.findOne({ where: { email } });

      if (!user) {
        res.status(401).render('login', { msg: '', err: 'Invalid email or password' });
        return;
      }

      const match = await validPassword(password, user.password);

      if (!match) {
        res.status(401).render('login', { msg: '', err: 'Invalid email or password' });
        return;
      }

      res.status(200).render('home', { msg: '', err: '' });
    } catch (error) {
      console.error(error);
      res.status(500).render('login', { msg: '', err: 'Unable to log in right now' });
    }
  },

  registerUser: async (req: Request, res: Response): Promise<void> => {
    try {
      const body = req.validated as RegisterUserInput;

      await User.create({
        firstName: body.firstName,
        lastName: body.lastName,
        userName: body.userName,
        phone: body.phone,
        email: body.email,
        password: body.password,
      });
      res.redirect('/api/v1/users/login');
    } catch (error) {
      console.error(error);
      res.status(400).render('register', { msg: '', err: getErrorMessage(error) });
    }
  },

  getUpdateUserForm: (_req: Request, res: Response): void => {
    res.render('register', { msg: '', err: '' });
  },

  updateUser: async (req: Request, res: Response): Promise<void> => {
    try {
      const user = await User.findByPk(getRouteParam(req.params.id));

      if (!user) {
        res.status(404).render('register', { msg: '', err: 'user not found' });
        return;
      }

      const updates = req.validated as UpdateUserInput;
      await user.update(updates);
      res.redirect('/');
    } catch (error) {
      console.error(error);
      res.status(500).render('register', { msg: '', err: getErrorMessage(error) });
    }
  },

  deleteUser: async (req: Request, res: Response): Promise<void> => {
    try {
      const deleted = await User.destroy({ where: { id: getRouteParam(req.params.id) } });

      if (!deleted) {
        res.status(404).json({ success: false, msg: 'user not found' });
        return;
      }

      res.redirect('/api/v1/users/login');
    } catch (error) {
      console.error(error);
      res.status(500).json({ success: false, err: getErrorMessage(error), msg: 'server error' });
    }
  },
};
