import express from 'express';
import cors from 'cors';
import { createStore } from './store';
import { showRoutes } from './routes';
import { accounts } from './auth';
import { catalog } from './catalog';
import { errors, query, Query } from './database';
import { uploads } from './uploads';
import swagger from 'swagger-ui-express';
import { document, endpoints } from './docs';
import { features } from './features';

export function createApp(store = createStore(), db: Query = query) {
  const app = express();
  app.use(cors({ origin: process.env['CORS_ORIGIN'] ?? 'http://localhost:4200' }));
  app.use(express.json());
  app.get('/api/openapi.json', (_req, res) => { res.json(document); });
  app.use('/api/docs', swagger.serve, swagger.setup(document));
  app.use('/api', showRoutes(store));
  app.use('/api', accounts(db), catalog(db), uploads(db));
  app.use('/api', features(db, endpoints));
  app.use(errors);
  return app;
}
