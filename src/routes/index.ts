import { Router } from 'express';
import storesRouter from './stores.js';
import urlsRouter from './urls.js';
import usersRouter from './users.js';

const router = Router();

router.get('/home', (_req, res) => {
  res.render('home', { err: '', msg: '' });
});

router.use('/users', usersRouter);
router.use('/urls', urlsRouter);
router.use('/stores', storesRouter);

export default router;
