import { z } from 'zod';
import { Endpoint, link, ref, title } from './features';

const visible = z.boolean().default(true);
const layout = z.strictObject({
  seconds:z.int().min(1).max(3600), reverse:z.boolean(),
  banners:z.array(z.strictObject({ title, image:link.nullable().default(null), video:ref.nullable().default(null), visible })).max(50),
  rows:z.array(z.strictObject({
    title, source:z.enum(['categories','live','category','channels','history']),
    category:z.string().trim().min(1).max(60).nullable().default(null),
    limit:z.int().min(1).max(255), visible,
  }).refine(r=>r.source!=='category' || !!r.category,'Thiếu danh mục')).max(50),
});

const read: Endpoint['handle'] = db=>async(_req,res)=>{
  const [data] = await db(`SELECT carousel_seconds AS seconds,carousel_reverse AS reverse,
    (SELECT b.title,b.image_url AS image,b.video_id AS video,b.is_visible AS visible
     FROM dbo.home_banners b LEFT JOIN dbo.videos v ON v.id=b.video_id LEFT JOIN dbo.categories g ON g.id=v.category_id
     WHERE @all=1 OR (b.is_visible=1 AND (b.video_id IS NULL OR (v.status IN ('published','live') AND g.is_visible=1)))
     ORDER BY b.sort_order,b.id FOR JSON PATH) AS banners,
    (SELECT s.title,s.source,c.code AS category,s.item_limit AS [limit],s.is_visible AS visible
     FROM dbo.home_sections s LEFT JOIN dbo.categories c ON c.id=s.category_id
     WHERE @all=1 OR (s.is_visible=1 AND (s.category_id IS NULL OR c.is_visible=1))
     ORDER BY s.sort_order,s.id FOR JSON PATH) AS sections
    FROM dbo.home_settings WHERE id=1`,{all:!!res.locals.user});
  res.json({seconds:Number(data.seconds),reverse:data.reverse,banners:JSON.parse(data.banners ?? '[]'),rows:JSON.parse(data.sections ?? '[]')});
};

export const home: Endpoint[] = [
  {method:'get',path:'/home',summary:'Banner và bố cục công khai',level:'public',handle:read},
  {method:'get',path:'/admin/home',summary:'Bố cục gồm các mục ẩn',level:'admin',handle:read},
  {method:'put',path:'/admin/home',summary:'Lưu bố cục và thứ tự banner',level:'admin',body:layout,
    handle:db=>async(req,res)=>{
      const {seconds,reverse,banners,rows} = layout.parse(req.body);
      await db(`SET XACT_ABORT ON; BEGIN TRANSACTION;
        UPDATE dbo.home_settings SET carousel_seconds=@seconds,carousel_reverse=@reverse WHERE id=1;
        DELETE FROM dbo.home_banners;
        DELETE FROM dbo.home_sections;
        INSERT dbo.home_banners(title,image_url,video_id,is_visible,sort_order)
          SELECT b.title,b.image,b.video,b.visible,j.[key] FROM OPENJSON(@banners) j
          CROSS APPLY OPENJSON(j.value) WITH (title nvarchar(200), image nvarchar(2048),video bigint,visible bit) b;
        INSERT dbo.home_sections(title,source,category_id,item_limit,is_visible,sort_order)
          SELECT s.title,s.source,g.id,s.[limit],s.visible,j.[key] FROM OPENJSON(@sections) j
          CROSS APPLY OPENJSON(j.value) WITH (title nvarchar(200), source nvarchar(20),category nvarchar(60),[limit] int,visible bit) s
          LEFT JOIN dbo.categories g ON s.source='category' AND g.code=s.category;
        COMMIT;`,{seconds,reverse,banners:JSON.stringify(banners),sections:JSON.stringify(rows)});
      res.sendStatus(204);
    }},
];
