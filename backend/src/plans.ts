import { z } from 'zod';
import { idParam } from './auth';
import { ApiError } from './database';
import { Endpoint, one } from './features';

export const slug = z.string().regex(/^[a-z0-9][a-z0-9-]{0,29}$/);
const price = z.int().min(0).max(4294967295);
const plan = z.strictObject({
  name: z.string().trim().min(1).max(100), visible: z.boolean().default(true),
  cover: z.enum(['sport','entertainment','complete']),
  prices: z.strictObject({ '1': price, '3': price, '12': price }),
  features: z.array(z.string().trim().min(1).max(100)).min(1).max(30),
  access: z.array(z.enum(['sports','movies','kids','hbo'])).max(4),
  maxDevices: z.int().min(1).max(255).default(1), sortOrder: z.int32().default(0),
});
const create = plan.extend({ id: slug });
const select = `SELECT p.id,COALESCE(p.name,p.name_key) AS name,p.cover,p.access_json,
  p.is_active AS visible,p.max_devices AS maxDevices,p.sort_order AS sortOrder,
  CAST(p.monthly_price AS float) AS monthly,CAST(p.quarter_price AS float) AS quarterly,
  CAST(p.annual_price AS float) AS annual,
  (SELECT feature_key AS label FROM dbo.plan_features WHERE plan_id=p.id ORDER BY sort_order FOR JSON PATH) AS benefits
  FROM dbo.plans p`;
function format({ monthly, quarterly, annual, benefits, access_json, ...row }: Record<string,any>) {
  return { ...row, prices: { 1: monthly, 3: quarterly, 12: annual },
    features: JSON.parse(benefits ?? '[]').map((r: {label:string}) => r.label), access: JSON.parse(access_json) };
}
const list: Endpoint['handle'] = db => async (req,res) => {
  const id = req.params.id ? slug.parse(req.params.id) : null;
  const rows = await db(`${select} WHERE (@id IS NULL OR p.id=@id) AND (@all=1 OR p.is_active=1)
    ORDER BY p.sort_order,p.id`, { id, all: !!res.locals.user });
  res.json(id ? format(one(rows)) : rows.map(format));
};
const save: Endpoint['handle'] = db => async (req,res) => {
  const isNew = req.method === 'POST';
  const { id, prices, features, access, ...fields } = isNew ? create.parse(req.body)
    : { id: slug.parse(req.params.id), ...plan.parse(req.body) };
  const write = isNew
    ? `INSERT dbo.plans(id,name,monthly_price,quarter_price,annual_price,cover,access_json,max_devices,is_active,sort_order)
       VALUES(@id,@name,@monthly,@quarterly,@annual,@cover,@groups,@maxDevices,@visible,@sortOrder);`
    : `UPDATE dbo.plans SET name=@name,monthly_price=@monthly,quarter_price=@quarterly,annual_price=@annual,
       cover=@cover,access_json=@groups,max_devices=@maxDevices,is_active=@visible,sort_order=@sortOrder WHERE id=@id;`;
  const rows = await db(`SET XACT_ABORT ON; BEGIN TRANSACTION;
    ${write}
    IF @@ROWCOUNT>0 BEGIN
      DELETE dbo.plan_features WHERE plan_id=@id;
      INSERT dbo.plan_features(plan_id,feature_key,sort_order) SELECT @id,value,[key] FROM OPENJSON(@benefits);
      DELETE dbo.plan_channels WHERE plan_id=@id;
      INSERT dbo.plan_channels(plan_id,channel_id)
        SELECT @id,c.id FROM dbo.channels c JOIN dbo.categories g ON g.id=c.category_id
        WHERE CASE g.code WHEN 'admin.sports' THEN 'sports' WHEN 'admin.movies' THEN 'movies'
          WHEN 'content.kids' THEN 'kids' END IN (SELECT value FROM OPENJSON(@groups));
    END;
    ${select} WHERE p.id=@id; COMMIT;`, { ...fields, id, monthly:prices[1], quarterly:prices[3], annual:prices[12],
      groups:JSON.stringify(access), benefits:JSON.stringify(features) });
  res.status(isNew ? 201 : 200).json(format(one(rows)));
};

export const code = z.string().trim().toUpperCase().regex(/^[A-Z0-9-]{4,24}$/);
const purchase = z.strictObject({ planId:slug, months:z.union([z.literal(1),z.literal(3),z.literal(12)]), code:code.optional() });

// Khóa tài khoản và mã trong cùng giao dịch với đơn để giới hạn lượt dùng không bị vượt.
const checkout: Endpoint['handle'] = db => async (req,res) => {
  const input = purchase.parse(req.body);
  const order = req.route.path === '/subscriptions';
  const [result] = await db(`SET XACT_ABORT ON; BEGIN TRANSACTION;
    DECLARE @now datetime2=SYSUTCDATETIME(), @today date=DATEADD(hour,7,SYSUTCDATETIME()),
      @price bigint, @discount bigint=0, @campaign bigint, @coupon bigint, @email nvarchar(190),
      @sub bigint, @rate int=0;
    SELECT @email=email FROM dbo.users WITH (UPDLOCK,HOLDLOCK) WHERE id=@uid;
    SELECT @price=CASE @months WHEN 1 THEN monthly_price WHEN 3 THEN quarter_price ELSE annual_price END
      FROM dbo.plans WITH (HOLDLOCK) WHERE id=@planId AND is_active=1;
    IF @code IS NOT NULL SELECT @coupon=id FROM dbo.discount_codes WITH (UPDLOCK,HOLDLOCK)
      WHERE code=@code AND is_active=1 AND (recipient IS NULL OR recipient=@email
        OR recipient=CONCAT('TV',FORMAT(CAST(@uid AS bigint),'0000')));
    SELECT TOP(1) @campaign=c.id,@discount=d.saving,@rate=CASE WHEN c.is_percent=1 THEN c.amount ELSE 0 END
    FROM dbo.campaigns c WITH (HOLDLOCK)
    LEFT JOIN dbo.discount_codes k ON k.campaign_id=c.id AND k.id=@coupon
    CROSS APPLY (SELECT CASE WHEN c.is_percent=1 THEN ROUND(@price*c.amount/100.0,0) ELSE c.amount END AS rawAmount) a
    CROSS APPLY (SELECT CASE WHEN c.cap>0 AND c.cap<a.rawAmount THEN c.cap ELSE a.rawAmount END AS saving) d
    WHERE @today BETWEEN c.starts_on AND c.ends_on AND (c.plan_id IS NULL OR c.plan_id=@planId)
      AND (c.first_only=0 OR NOT EXISTS(SELECT 1 FROM dbo.subscriptions WHERE user_id=@uid AND status<>'cancelled'))
      AND ((@code IS NULL AND c.automatic=1) OR (c.automatic=0 AND k.id IS NOT NULL
        AND (k.max_uses IS NULL OR k.max_uses>(SELECT COUNT(*) FROM dbo.subscriptions WHERE discount_code_id=k.id AND status<>'cancelled'))
        AND k.per_user>(SELECT COUNT(*) FROM dbo.subscriptions WHERE user_id=@uid AND discount_code_id=k.id AND status<>'cancelled')))
    ORDER BY d.saving DESC,c.id;
    IF @discount>@price SET @discount=@price;
    IF @price IS NULL SELECT 404 AS problem;
    ELSE IF @code IS NOT NULL AND @campaign IS NULL SELECT 422 AS problem;
    ELSE IF @buy=1 AND EXISTS(SELECT 1 FROM dbo.subscriptions WHERE user_id=@uid AND status='pending') SELECT 409 AS problem;
    ELSE BEGIN
      IF @buy=1 BEGIN
        INSERT dbo.subscriptions(user_id,plan_id,months,monthly_price,original_amount,discount_percent,
          campaign_id,discount_code_id,total_amount,starts_at,expires_at)
        VALUES(@uid,@planId,@months,(@price-@discount)/@months,@price,@rate,@campaign,@coupon,
          @price-@discount,@now,DATEADD(month,@months,@now));
        SET @sub=SCOPE_IDENTITY();
      END;
      SELECT @sub AS id,@planId AS planId,@months AS months,@campaign AS campaignId,
        CAST(@price AS float) AS price,CAST(@discount AS float) AS discount,
        CAST(@price-@discount AS float) AS total,CASE WHEN @buy=1 THEN 'pending' ELSE 'quote' END AS status;
    END; COMMIT;`, { ...input, code:input.code ?? null, uid:res.locals.user.id, buy:order });
  if (result.problem) throw new ApiError(result.problem, result.problem===404 ? 'Gói không còn bán'
    : result.problem===409 ? 'Đã có đơn chờ xác nhận' : 'Mã không hợp lệ hoặc không đủ điều kiện');
  res.status(order ? 201 : 200).json(result);
};

const subscriptions: Endpoint['handle'] = db => async (req,res) => {
  res.json(await db(`SELECT id,user_id AS userId,plan_id AS planId,months,original_amount AS price,total_amount AS total,
    starts_at AS startsAt,expires_at AS expires,
    CASE WHEN status='active' AND expires_at<=SYSUTCDATETIME() THEN 'expired' ELSE status END AS status
    FROM dbo.subscriptions WHERE @all=1 OR user_id=@uid ORDER BY id DESC`,
    { uid:res.locals.user.id, all:req.route.path === '/admin/subscriptions' }));
};
const decision = z.strictObject({ status:z.enum(['active','cancelled']) });
export const plans: Endpoint[] = [
  { method:'get', path:'/plans', level:'public', summary:'Gói đang bán', handle:list },
  { method:'get', path:'/plans/:id', level:'public', summary:'Chi tiết gói', handle:list },
  { method:'get', path:'/admin/plans', level:'admin', summary:'Tất cả gói', handle:list },
  { method:'post', path:'/plans', level:'admin', summary:'Thêm gói', body:create, handle:save },
  { method:'put', path:'/plans/:id', level:'admin', summary:'Sửa giá, quyền và hiển thị', body:plan, handle:save },
  { method:'post', path:'/subscriptions/quote', level:'user', summary:'Kiểm tra mã và tính giá', body:purchase, handle:checkout },
  { method:'post', path:'/subscriptions', level:'user', summary:'Đăng ký gói chờ xác nhận', body:purchase, handle:checkout },
  { method:'get', path:'/subscriptions', level:'user', summary:'Các đơn của tôi', handle:subscriptions },
  { method:'get', path:'/admin/subscriptions', level:'admin', summary:'Danh sách đơn', handle:subscriptions },
  { method:'patch', path:'/subscriptions/:id', level:'admin', summary:'Duyệt hoặc hủy đơn chờ', body:decision,
    handle:db=>async(req,res)=>{
      const rows = await db(`UPDATE dbo.subscriptions SET status=@status,starts_at=SYSUTCDATETIME(),
        expires_at=DATEADD(month,months,SYSUTCDATETIME()) OUTPUT inserted.id,inserted.status
        WHERE id=@id AND status='pending'`, { id:idParam.parse(req.params.id), ...decision.parse(req.body) });
      res.json(one(rows));
    } },
];
