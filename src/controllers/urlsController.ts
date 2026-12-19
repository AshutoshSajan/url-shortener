import type { Request, Response } from 'express';
import { Url } from '../models/index.js';
import { getErrorMessage, getRouteParam, generateSlug } from '../utils/helpers.js';
import type { CreateUrlInput, UpdateUrlInput } from '../validation/schemas.js';

export default {
  createUrl: async (req: Request, res: Response): Promise<void> => {
    try {
      const { url, slug } = req.validated as CreateUrlInput;
      const created = await Url.create({ url, slug: slug ?? generateSlug() });
      res.status(201).json({
        success: true,
        msg: 'Short link created',
        url: {
          id: created.id,
          url: created.url,
          slug: created.slug,
        },
      });
    } catch (error) {
      console.error(error);
      res.status(400).json({ success: false, msg: getErrorMessage(error) });
    }
  },

  getUrlBySlug: async (req: Request, res: Response): Promise<void> => {
    try {
      const url = await Url.findOne({ where: { slug: getRouteParam(req.params.slug) } });

      if (!url) {
        res.status(404).send('URL not found');
        return;
      }

      res.redirect(url.url);
    } catch (error) {
      res.status(500).json({ success: false, err: getErrorMessage(error), msg: 'server error' });
    }
  },

  updateUrl: async (req: Request, res: Response): Promise<void> => {
    try {
      const updates = req.validated as UpdateUrlInput;
      const [updated] = await Url.update(updates, {
        where: { id: getRouteParam(req.params.id) },
      });

      if (!updated) {
        res.status(404).json({ success: false, msg: 'url not found' });
        return;
      }

      res.status(200).json({ success: true });
    } catch (error) {
      res.status(400).json({ success: false, err: getErrorMessage(error), msg: 'server error' });
    }
  },

  deleteUrl: async (req: Request, res: Response): Promise<void> => {
    try {
      const deleted = await Url.destroy({ where: { id: getRouteParam(req.params.id) } });

      if (!deleted) {
        res.status(404).json({ success: false, msg: 'url not found' });
        return;
      }

      res.status(200).json({ success: true });
    } catch (error) {
      res.status(500).json({ success: false, err: getErrorMessage(error), msg: 'server error' });
    }
  },
};
