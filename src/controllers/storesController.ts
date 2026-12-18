import type { Request, Response } from 'express';
import type { Includeable } from 'sequelize';
import { Store, Url, User } from '../models/index.js';
import { getErrorMessage, getRouteParam } from '../utils/helpers.js';

const storeIncludes: Includeable[] = [
  { model: User, attributes: { exclude: ['password'] } },
  { model: Url },
];

export default {
  getStoreById: async (req: Request, res: Response): Promise<void> => {
    try {
      const store = await Store.findByPk(getRouteParam(req.params.id), { include: storeIncludes });

      if (!store) {
        res.status(404).json({ success: false, msg: 'store not found' });
        return;
      }

      res.status(200).json(store);
    } catch (error) {
      res.status(500).json({ success: false, err: getErrorMessage(error), msg: 'server error' });
    }
  },

  getStores: async (_req: Request, res: Response): Promise<void> => {
    try {
      const stores = await Store.findAll({ include: storeIncludes });
      res.status(200).json(stores);
    } catch (error) {
      res.status(500).json({ success: false, err: getErrorMessage(error), msg: 'server error' });
    }
  },

  createStore: (_req: Request, res: Response): void => {
    res.send('create store');
  },

  updateStore: (_req: Request, res: Response): void => {
    res.send('update store');
  },

  deleteStore: (_req: Request, res: Response): void => {
    res.send('delete store');
  },
};
