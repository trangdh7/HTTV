import { z } from 'zod';
import { idParam } from './auth';
import { ApiError } from './database';
import { Endpoint, ref } from './features';

const target = z.strictObject({ type:z.enum(['video','channel','event']), targetId:ref });
const progress = target.extend({ positionSeconds:z.int().min(0).max(2147483647) });
const visible = {
  video:`SELECT v.id FROM dbo.videos v JOIN dbo.categories g ON g.id=v.category_id
    WHERE v.status IN ('published','live') AND g.is_visible=1`,
  channel:`SELECT c.id FROM dbo.channels c JOIN dbo.categories g ON g.id=c.category_id
    WHERE c.is_visible=1 AND g.is_visible=1`,
  event:`SELECT e.id FROM dbo.schedule_events e JOIN dbo.channels c ON c.id=e.channel_id
    JOIN dbo.categories g ON g.id=c.category_id WHERE e.status='published' AND c.is_visible=1 AND g.is_visible=1`,
};

function viewingRoutes(history:boolean): Endpoint[] {
  const path = history ? '/history' : '/watchlist';
  const table = history ? 'watch_history' : 'watchlist_items';
  const label = history ? 'lịch sử xem' : 'danh sách yêu thích';
  const timestamp = history ? 'watched_at' : 'created_at';
  const body = history ? progress : target;
  const select = `SELECT w.id, CASE WHEN w.video_id IS NOT NULL THEN 'video' WHEN w.channel_id IS NOT NULL THEN 'channel'
      ELSE 'event' END AS type, COALESCE(w.video_id,w.channel_id,w.event_id) AS targetId,
      COALESCE(v.title,c.name,e.title) AS title, COALESCE(v.image_url,c.logo_url,e.image_url) AS image,
      w.${timestamp} AS savedAt ${history ? ',w.position_seconds AS positionSeconds' : ''}
    FROM dbo.${table} w LEFT JOIN dbo.videos v ON v.id=w.video_id LEFT JOIN dbo.channels c ON c.id=w.channel_id
    LEFT JOIN dbo.schedule_events e ON e.id=w.event_id WHERE w.user_id=@uid`;
  return [
    {method:'get',path,level:'user',summary:'Xem '+label,handle:db=>async(_req,res)=>{
      res.json(await db(`${select} AND (w.video_id IN (${visible.video}) OR w.channel_id IN (${visible.channel})
        OR w.event_id IN (${visible.event})) ORDER BY w.${timestamp} DESC,w.id DESC`,{uid:res.locals.user.id}));
    }},
    {method:'put',path,level:'user',summary:'Cập nhật '+label,body,handle:db=>async(req,res)=>{
      const input = body.parse(req.body);
      const column = input.type + '_id';
      const [row] = await db(`SET XACT_ABORT ON; BEGIN TRANSACTION;
        DECLARE @row bigint;
        IF @target IN (${visible[input.type]}) BEGIN
          SELECT @row=id FROM dbo.${table} WITH(UPDLOCK,HOLDLOCK) WHERE user_id=@uid AND ${column}=@target;
          IF @row IS NULL BEGIN
            INSERT dbo.${table}(user_id,${column}${history?',position_seconds':''})
              VALUES(@uid,@target${history?',@position':''});
            SET @row=SCOPE_IDENTITY();
          END
          ${history?'ELSE UPDATE dbo.watch_history SET watched_at=SYSUTCDATETIME(),position_seconds=@position WHERE id=@row;':''}
        END;
        ${select} AND w.id=@row; COMMIT;`,
        { uid:res.locals.user.id, target:input.targetId, position:'positionSeconds' in input ? input.positionSeconds : 0 });
      if (!row) throw new ApiError(404,'Nội dung không khả dụng');
      res.json(row);
    }},
    {method:'delete',path:path+'/:id',level:'user',summary:'Xóa một mục trong '+label,handle:db=>async(req,res)=>{
      const [row] = await db(`DELETE dbo.${table} OUTPUT deleted.id WHERE user_id=@uid AND id=@id`,
        {uid:res.locals.user.id,id:idParam.parse(req.params.id)});
      if (!row) throw new ApiError(404,'Không tìm thấy mục');
      res.sendStatus(204);
    }},
  ];
}

export const viewing = [...viewingRoutes(false),...viewingRoutes(true)];
