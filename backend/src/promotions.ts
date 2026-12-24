import { z } from 'zod';
import { collection } from './collections';
import { date, Endpoint, ref } from './features';
import { code, slug } from './plans';

const campaign = z.strictObject({
  name:z.string().trim().min(1).max(100), plan:slug.nullable().default(null),
  start:date, end:date, percent:z.boolean(), amount:z.int().positive().max(999999999),
  cap:z.int().min(0).max(999999999).default(0), first:z.boolean().default(false),
  automatic:z.boolean().default(false), icon:z.enum(['trophy','gift','flag','video']).default('gift'),
}).refine(c=>c.start<=c.end && (c.percent ? c.amount<=100 : !c.cap),'Sai ngày hoặc mức giảm');

const count = z.int().min(1).max(99999999);
const coupon = z.strictObject({
  code, campaign:ref, recipient:z.union([z.email().max(190),z.string().regex(/^TV\d{4,19}$/)]).nullable().default(null),
  limit:count.nullable().default(null), perUser:count.default(1), active:z.boolean().default(true),
}).refine(c=>!c.limit || c.perUser<=c.limit,'Giới hạn mỗi tài khoản vượt tổng lượt');

export const promotions: Endpoint[] = [
  ...collection({
    path:'/campaigns', table:'campaigns', label:'đợt khuyến mãi', schema:campaign,
    fields:{name:'name',plan:'plan_id',start:'starts_on',end:'ends_on',percent:'is_percent',
      amount:'amount',cap:'cap',first:'first_only',automatic:'automatic',icon:'icon'},
    check:`@automatic=1 AND EXISTS(SELECT 1 FROM dbo.discount_codes WITH(UPDLOCK,HOLDLOCK) WHERE campaign_id=@id)`,
  }),
  ...collection({
    path:'/coupons', table:'discount_codes', label:'mã giảm giá', schema:coupon,
    fields:{code:'code',campaign:'campaign_id',recipient:'recipient',limit:'max_uses',perUser:'per_user',active:'is_active'},
    extra:`,(SELECT COUNT(*) FROM dbo.subscriptions s WHERE s.discount_code_id=r.id AND s.status<>'cancelled') AS used`,
    check:`NOT EXISTS(SELECT 1 FROM dbo.campaigns WITH(HOLDLOCK) WHERE id=@campaign AND automatic=0)
      OR EXISTS(SELECT 1 FROM dbo.discount_codes WITH(UPDLOCK,HOLDLOCK) WHERE code=@code AND (@id IS NULL OR id<>@id))
      OR EXISTS(SELECT 1 FROM dbo.subscriptions WHERE discount_code_id=@id AND status<>'cancelled'
        GROUP BY user_id HAVING COUNT(*)>@perUser)
      OR @limit<(SELECT COUNT(*) FROM dbo.subscriptions WHERE discount_code_id=@id AND status<>'cancelled')
      OR EXISTS(SELECT 1 FROM dbo.subscriptions WHERE discount_code_id=@id AND campaign_id<>@campaign)`,
  }),
];
