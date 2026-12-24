import express from 'express';
import cors from 'cors';
import { createStore } from './store';
import { showRoutes } from './routes';

export function createApp(store = createStore()) {
  const app = express();
  app.use(cors({ origin: process.env['CORS_ORIGIN'] ?? 'http://localhost:4200' }));
  app.use(express.json());
  app.use('/api', showRoutes(store));
  return app;
}
