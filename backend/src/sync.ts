import { z } from 'zod';
import { ApiError, Query } from './database';
import { feed, ingest } from './operations';

// Chỉ truy cập địa chỉ HTTPS do người vận hành khai báo cho từng nguồn.
// Nguồn YouTube có thể dùng bộ chuyển đổi riêng trả cùng định dạng JSON.
function feeds() {
  return z.record(z.string(),z.url({protocol:/^https$/})).parse(JSON.parse(process.env.SYNC_FEEDS || '{}'));
}

export async function runSync(db:Query, id:string, request = fetch) {
  const url = feeds()[id];
  if (!url) throw new ApiError(409,'Nguồn chưa được cấu hình trong SYNC_FEEDS');
  const [source] = await db('SELECT name FROM dbo.sync_sources WHERE id=@id',{id});
  if (!source) throw new ApiError(404,'Không tìm thấy nguồn');
  try {
    const response = await request(url,{redirect:'error',signal:AbortSignal.timeout(15000)});
    if (!response.ok || !response.body) throw new Error();
    const reader = response.body.getReader();
    const chunks: Buffer[] = [];
    let size = 0;
    for (;;) {
      const {done,value} = await reader.read();
      if (done) break;
      if ((size += value.byteLength) > 1048576) {
        await reader.cancel();
        throw new Error();
      }
      chunks.push(Buffer.from(value));
    }
    const {videos} = feed.parse(JSON.parse(Buffer.concat(chunks).toString('utf8')));
    const [result] = await db(ingest,{id,data:JSON.stringify(videos)});
    if (!result) throw new Error();
    return result;
  } catch {
    await db(`INSERT dbo.sync_logs(source_id,source_name,message_key,is_warning)
      SELECT id,name,'admin.setupNeeded',1 FROM dbo.sync_sources WHERE id=@id`,{id});
    throw new ApiError(502,'Không thể nhập dữ liệu từ nguồn');
  }
}

export function startSync(db:Query) {
  if (!process.env.SYNC_FEEDS) return;
  const urls = feeds();
  let running = false;
  const tick = async () => {
    if (running) return;
    running = true;
    try {
      const [due] = await db(`UPDATE dbo.sync_settings SET next_run_at=DATEADD(minute,interval_minutes,SYSUTCDATETIME())
        OUTPUT inserted.id WHERE id=1 AND is_enabled=1 AND (next_run_at IS NULL OR next_run_at<=SYSUTCDATETIME())`);
      if (!due) return;
      for (const {id} of await db('SELECT id FROM dbo.sync_sources WHERE is_automatic=1')) {
        if (urls[id]) await runSync(db,String(id)).catch(()=>console.warn('Không thể đồng bộ nguồn',id));
      }
    } catch { console.warn('Không thể đọc lịch đồng bộ'); }
    finally { running=false; }
  };
  void tick();
  return setInterval(tick,60000).unref();
}
