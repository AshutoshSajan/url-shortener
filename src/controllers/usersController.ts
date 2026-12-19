import type { Request, Response } from 'express';
import { User } from '../models/index.js';
import { getErrorMessage, getRouteParam, validPassword } from '../utils/helpers.js';
import type {
  EmailQueryInput,
  LoginInput,
  RegisterUserInput,
  UpdateUserInput,
} from '../validation/schemas.js';

function serializeUser(user: User) {
  return {
    id: user.id,
    firstName: user.firstName,
    lastName: user.lastName,
    userName: user.userName,
    email: user.email,
  };
}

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

  getCurrentUser: async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = req.session.userId;

      if (!userId) {
        res.status(401).json({ success: false, msg: 'Please sign in to continue' });
        return;
      }

      const user = await User.findByPk(userId, {
        attributes: { exclude: ['password'] },
      });

      if (!user) {
        res.status(401).json({ success: false, msg: 'Please sign in to continue' });
        return;
      }

      res.status(200).json({ success: true, user: serializeUser(user) });
    } catch (error) {
      console.error(error);
      res.status(500).json({ success: false, msg: 'Unable to load your account right now' });
    }
  },

  loginUser: async (req: Request, res: Response): Promise<void> => {
    try {
      const { email, password } = req.validated as LoginInput;
      const user = await User.findOne({ where: { email } });

      if (!user) {
        res.status(401).json({ success: false, msg: 'Invalid email or password' });
        return;
      }

      const match = await validPassword(password, user.password);

      if (!match) {
        res.status(401).json({ success: false, msg: 'Invalid email or password' });
        return;
      }

      await new Promise<void>((resolve, reject) => {
        req.session.regenerate((error) => {
          if (error) {
            reject(error);
            return;
          }
          req.session.userId = user.id;
          resolve();
        });
      });

      res.status(200).json({
        success: true,
        msg: 'Signed in successfully',
        user: serializeUser(user),
      });
    } catch (error) {
      console.error(error);
      res.status(500).json({ success: false, msg: 'Unable to log in right now' });
    }
  },

  logoutUser: async (req: Request, res: Response): Promise<void> => {
    try {
      await new Promise<void>((resolve, reject) => {
        req.session.destroy((error) => {
          if (error) {
            reject(error);
            return;
          }
          resolve();
        });
      });
      res.clearCookie('connect.sid');
      res.status(200).json({ success: true, msg: 'Signed out successfully' });
    } catch (error) {
      console.error(error);
      res.status(500).json({ success: false, msg: 'Unable to sign out right now' });
    }
  },

  registerUser: async (req: Request, res: Response): Promise<void> => {
    try {
      const body = req.validated as RegisterUserInput;

      const user = await User.create({
        firstName: body.firstName,
        lastName: body.lastName,
        userName: body.userName,
        phone: body.phone,
        email: body.email,
        password: body.password,
      });
      res.status(201).json({
        success: true,
        msg: 'Account created',
        user: serializeUser(user),
      });
    } catch (error) {
      console.error(error);
      res.status(400).json({ success: false, msg: getErrorMessage(error) });
    }
  },

  updateUser: async (req: Request, res: Response): Promise<void> => {
    try {
      const user = await User.findByPk(getRouteParam(req.params.id));

      if (!user) {
        res.status(404).json({ success: false, msg: 'user not found' });
        return;
      }

      const updates = req.validated as UpdateUserInput;
      await user.update(updates);
      res.status(200).json({ success: true, msg: 'User updated' });
    } catch (error) {
      console.error(error);
      res.status(500).json({ success: false, msg: getErrorMessage(error) });
    }
  },

  deleteUser: async (req: Request, res: Response): Promise<void> => {
    try {
      const deleted = await User.destroy({ where: { id: getRouteParam(req.params.id) } });

      if (!deleted) {
        res.status(404).json({ success: false, msg: 'user not found' });
        return;
      }

      res.status(200).json({ success: true, msg: 'User deleted' });
    } catch (error) {
      console.error(error);
      res.status(500).json({ success: false, err: getErrorMessage(error), msg: 'server error' });
    }
  },
};
