import 'dotenv/config';
import { createApp } from './app';
import { startSync } from './sync';
import { query } from './database';

const port = Number(process.env['PORT']) || 3000;
createApp().listen(port, (error?: NodeJS.ErrnoException) => {
  if (error) {
    console.error(error.code === 'EADDRINUSE' ? `Cổng ${port} đang được sử dụng. Hãy kiểm tra backend đang chạy hoặc đổi PORT.` : error);
    process.exitCode = 1;
    return;
  }
  console.log(`Tài liệu API tại http://localhost:${port}/api/docs/`);
  startSync(query);
});
