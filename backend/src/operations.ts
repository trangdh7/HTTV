import { z } from 'zod';
import { idParam } from './auth';
import { collection } from './collections';
import { Endpoint, link, one, ref, title } from './features';

const settings = z.strictObject({ enabled:z.boolean(), minutes:z.int().min(1).max(10080) });
const source = z.strictObject({
  name:z.string().trim().min(1).max(100), type:z.enum(['api','youtube']),
  address:z.string().trim().max(2048), categoryId:ref, automatic:z.boolean(),
});
export const feed = z.strictObject({
  videos:z.array(z.strictObject({
    externalId:z.string().trim().min(1).max(100), title,
    source:z.enum(['HLS','YouTube','MP4']), mediaUrl:link, imageUrl:link.optional(),
  })).max(100),
}).refine(data=>new Set(data.videos.map(v=>v.externalId.toLowerCase())).size===data.videos.length,'Trùng externalId');

const config = 'SELECT is_enabled AS enabled,interval_minutes AS minutes,last_run_at AS lastRunAt,next_run_at AS nextRunAt FROM dbo.sync_settings WHERE id=1';

// Không ghi đè các thay đổi biên tập. Video mới luôn vào thư viện ở trạng thái nháp.
export const ingest = `SET XACT_ABORT ON; BEGIN TRANSACTION;
  DECLARE @name nvarchar(100), @category bigint, @added int, @now datetime2=SYSUTCDATETIME();
  SELECT @name=s.name,@category=s.category_id FROM dbo.sync_sources s WITH(UPDLOCK,HOLDLOCK)
    JOIN dbo.categories c ON c.id=s.category_id WHERE s.id=@id AND c.kind IN ('both','video');
  IF @name IS NOT NULL BEGIN
    INSERT dbo.videos(title,category_id,source,media_url,image_url,sync_source_id,external_id)
      SELECT v.title,@category,v.source,v.mediaUrl,v.imageUrl,@id,v.externalId
      FROM OPENJSON(@data) WITH (externalId nvarchar(100),title nvarchar(200),source nvarchar(20),
        mediaUrl nvarchar(2048),imageUrl nvarchar(2048)) v
      WHERE NOT EXISTS (SELECT 1 FROM dbo.videos WHERE sync_source_id=@id AND external_id=v.externalId);
    SET @added=@@ROWCOUNT;
    UPDATE dbo.sync_sources SET last_run_at=@now WHERE id=@id;
    UPDATE dbo.sync_settings SET last_run_at=@now,
      next_run_at=CASE WHEN is_enabled=1 THEN DATEADD(minute,interval_minutes,@now) END WHERE id=1;
    INSERT dbo.sync_logs(source_id,source_name,message_key)
      VALUES(@id,@name,CASE WHEN @added>0 THEN 'admin.newVideos' ELSE 'admin.noNewVideos' END);
    SELECT @added AS added;
  END; COMMIT;`;

export const operations: Endpoint[] = [
  ...collection({table:'sync_sources',path:'/sync/sources',label:'nguồn đồng bộ',schema:source,deletable:true,
    fields:{name:'name',type:'type',address:'address',categoryId:'category_id',automatic:'is_automatic'},
    extra:',r.last_run_at AS lastRunAt',
    check:"NOT EXISTS(SELECT 1 FROM dbo.categories WHERE id=@categoryId AND kind IN ('video','both'))"}),
  {method:'get',path:'/sync/settings',level:'admin',summary:'Cấu hình đồng bộ',
    handle:db=>async(_req,res)=>{res.json(one(await db(config)));}},
  {method:'put',path:'/sync/settings',level:'admin',summary:'Đặt lịch đồng bộ',body:settings,
    handle:db=>async(req,res)=>{
      res.json(one(await db(`UPDATE dbo.sync_settings SET is_enabled=@enabled,interval_minutes=@minutes,
        next_run_at=CASE WHEN @enabled=1 THEN DATEADD(minute,@minutes,SYSUTCDATETIME()) END WHERE id=1;
        ${config}`,settings.parse(req.body))));
    }},
  {method:'post',path:'/sync/sources/:id/import',level:'admin',summary:'Nhập tối đa 100 video theo mã ngoài',body:feed,
    handle:db=>async(req,res)=>{
      const data = JSON.stringify(feed.parse(req.body).videos);
      res.json(one(await db(ingest,{id:idParam.parse(req.params.id),data})));
    }},
  {method:'get',path:'/sync/logs',level:'admin',summary:'50 lượt đồng bộ gần nhất',
    handle:db=>async(_req,res)=>{
      res.json(await db(`SELECT TOP(50) id,source_id AS sourceId,source_name AS name,message_key AS message,
        is_warning AS warning,created_at AS createdAt FROM dbo.sync_logs ORDER BY id DESC`));
    }},
  {method:'get',path:'/dashboard',level:'admin',summary:'Thống kê quản trị và lịch sắp phát',
    handle:db=>async(_req,res)=>{
      const [stats] = await db(`DECLARE @now datetime2=SYSUTCDATETIME();
        SELECT (SELECT COUNT(*) FROM dbo.users WHERE role='customer') AS customers,
        (SELECT COUNT(*) FROM dbo.channels) AS channels,
        (SELECT COUNT(*) FROM dbo.videos) AS videos,
        (SELECT COUNT(*) FROM dbo.subscriptions WHERE status='active' AND starts_at<=@now AND expires_at>@now) AS activeSubscriptions,
        (SELECT COUNT(*) FROM dbo.subscriptions WHERE status='pending') AS pendingOrders,
        (SELECT COALESCE(SUM(amount),0) FROM dbo.payments WHERE status='paid') AS paidAmount,
        (SELECT TOP(10) e.id,e.title,e.color,c.name AS channel,e.channel_id AS channelId,starts_at AS startsAt,ends_at AS endsAt
          FROM dbo.schedule_events e JOIN dbo.channels c ON c.id=e.channel_id WHERE e.status='published' AND ends_at>@now ORDER BY starts_at,e.id FOR JSON PATH) AS events,
        (SELECT TOP(4) id,title,status,updated_at AS updatedAt FROM dbo.videos ORDER BY updated_at DESC,id DESC FOR JSON PATH) AS recent`);
      res.json({...stats,events:JSON.parse(stats.events ?? '[]'),recent:JSON.parse(stats.recent ?? '[]')});
    }},
];
