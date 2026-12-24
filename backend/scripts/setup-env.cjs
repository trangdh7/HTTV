const { randomBytes } = require('node:crypto');
const { readFileSync, writeFileSync } = require('node:fs');

const template = readFileSync('.env.example', 'utf8');
try {
  writeFileSync('.env', template.replace(/^JWT_SECRET=$/m, 'JWT_SECRET=' + randomBytes(48).toString('hex')), { flag: 'wx' });
  console.log('Đã tạo .env với JWT_SECRET riêng. Kiểm tra DB_SERVER trước khi chạy.');
} catch (error) {
  if (error.code !== 'EEXIST') throw error;
  console.log('Giữ nguyên file .env hiện có.');
}
