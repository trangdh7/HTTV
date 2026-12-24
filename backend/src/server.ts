import 'dotenv/config';
import { createApp } from './app';

import { startSync } from './sync';
import { query } from './database';

startSync(query);
const port = Number(process.env['PORT']) || 3000;
createApp().listen(port, () => console.log(`API chạy tại http://localhost:${port}/api`));
