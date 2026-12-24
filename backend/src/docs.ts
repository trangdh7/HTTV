import { runSync } from './sync';
import { operations } from './operations';
import { viewing } from './viewing';
import { home } from './home';
import { promotions } from './promotions';
import { plans } from './plans';
import { z } from 'zod';
import { accountBodies, idParam } from './auth';
import { catalogBodies } from './catalog';
import { schedule } from './schedule';
import type { Endpoint } from './features';

type Level = 'public' | 'user' | 'admin';
const paths: Record<string, Record<string, unknown>> = {};
function route(method: string, path: string, summary: string, level: Level, body?: z.ZodType, list = false, filters: string[] = []) {
  const parameters = [];
  for (const [,name] of path.matchAll(/\{(\w+)\}/g)) parameters.push({ name, in: 'path', required: true, schema: { type: 'string' } });
  for (const name of filters) parameters.push({ name, in: 'query', schema: { type: 'string' } });
  if (list) {
    parameters.push({ name: 'all', in: 'query', description: 'Admin xem cả nội dung ẩn', schema: { type: 'boolean' } });
    if (!path.includes('{id}')) {
      parameters.push({ name: 'q', in: 'query', schema: { type: 'string' } });
      if (path !== '/categories') parameters.push({ name: 'categoryId', in: 'query', schema: { type: 'integer' } });
    }
  }
  const requestBody = path === '/uploads'
    ? { required: true, content: { 'multipart/form-data': { schema: { type: 'object', required: ['file'], properties: { file: { type: 'string', format: 'binary' } } } } } }
    : body && { required: true, content: { 'application/json': { schema: z.toJSONSchema(body, { io: 'input', target: 'openapi-3.0' }) } } };
  (paths[path] ??= {})[method] = {
    tags: [path.split('/')[1]], summary: level === 'admin' ? 'Admin · ' + summary : summary,
    security: level === 'public' ? (list ? [{ bearer: [] }, {}] : []) : [{ bearer: [] }],
    parameters, requestBody,
    responses: { '2XX': { description: 'Thành công' }, default: { description: 'Yêu cầu thất bại' } },
  };
}
route('post', '/auth/register', 'Đăng ký', 'public', accountBodies.register);
route('post', '/auth/login', 'Đăng nhập', 'public', accountBodies.login);
route('post', '/auth/refresh', 'Đổi refresh token lấy cặp token mới', 'public', accountBodies.refresh);
route('post', '/auth/logout', 'Đăng xuất', 'user');
route('get', '/users/me', 'Hồ sơ', 'user');
route('put', '/users/me', 'Cập nhật hồ sơ', 'user', accountBodies.profile);
route('put', '/users/me/password', 'Đổi mật khẩu và đăng xuất mọi phiên', 'user', accountBodies.password);
route('get', '/users', 'Danh sách người dùng', 'admin');
route('patch', '/users/{id}', 'Phân quyền và trạng thái tài khoản', 'admin', accountBodies.access);
for (const [resource, schema] of Object.entries(catalogBodies)) {
  const path = '/' + resource;
  route('get', path, 'Danh sách', 'public', undefined, true);
  route('get', path + '/{id}', 'Chi tiết', 'public', undefined, true);
  route('post', path, 'Tạo mới', 'admin', schema);
  route('put', path + '/{id}', 'Thay thế', 'admin', schema);
  route('delete', path + '/{id}', 'Xoá', 'admin');
}
route('post', '/uploads', 'Tải PNG, JPEG, WebP hoặc MP4 lên (tối đa 200 MiB)', 'admin');

export const endpoints: Endpoint[] = [
  ...schedule, ...plans, ...promotions, ...home, ...viewing, ...operations,
  {method:'post',path:'/sync/sources/:id/run',level:'admin',summary:'Đồng bộ nguồn đã cấu hình',handle:db=>async(req,res)=>{
    res.json(await runSync(db,idParam.parse(req.params.id)));
  }},
];
for (const e of endpoints) route(e.method, e.path.replace(/:(\w+)/g, '{$1}'), e.summary, e.level, e.body, false, e.filters);

export const document = {
  openapi: '3.0.3',
  info: { title: 'TV Channel API', version: '1.0.0', description: 'Đăng nhập rồi dán accessToken vào Authorize. Mật khẩu từ 8 ký tự, tối đa 72 byte.' },
  servers: [{ url: '/api' }],
  components: { securitySchemes: { bearer: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' } } },
  paths,
};
