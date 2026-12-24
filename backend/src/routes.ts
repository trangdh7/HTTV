import { Router } from 'express';
import { Store } from './store';
import { parseShow } from './validate';

export function showRoutes(store: Store) {
  const router = Router();
  const notFound = { message: 'Không tìm thấy chương trình' };

  router.get('/genres', (_req, res) => {
    res.json(store.genres());
  });

  router.get('/shows', (req, res) => {
    const { q, genre } = req.query;
    res.json(store.list(typeof q === 'string' ? q : '', typeof genre === 'string' ? genre : ''));
  });

  router.get('/shows/:id', (req, res) => {
    const show = store.get(Number(req.params.id));
    if (!show) return void res.status(404).json(notFound);
    res.json(show);
  });

  router.post('/shows', (req, res) => {
    const parsed = parseShow(req.body);
    if ('errors' in parsed) return void res.status(400).json({ errors: parsed.errors });
    res.status(201).json(store.create(parsed.value));
  });

  router.put('/shows/:id', (req, res) => {
    const parsed = parseShow(req.body);
    if ('errors' in parsed) return void res.status(400).json({ errors: parsed.errors });
    const show = store.update(Number(req.params.id), parsed.value);
    if (!show) return void res.status(404).json(notFound);
    res.json(show);
  });

  router.delete('/shows/:id', (req, res) => {
    if (!store.remove(Number(req.params.id))) return void res.status(404).json(notFound);
    res.status(204).end();
  });

  return router;
}
