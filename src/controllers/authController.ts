import type { NextFunction, Request, Response } from 'express';
import { User } from '../models/index.js';

export default {
  isUserLoggedIn: async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    try {
      const id = req.user?.id;

      if (!id) {
        next(new Error('user is not authenticated'));
        return;
      }

      const user = await User.findByPk(id);

      if (!user) {
        next(new Error('user does not exist'));
        return;
      }

      next();
    } catch (error) {
      next(error);
    }
  },
};
