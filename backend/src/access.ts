import { Query } from './database';

const requiredAccess: Record<string,string> = {
  'admin.sports':'sports','admin.football':'sports','admin.racing':'sports','admin.martial':'sports','admin.golf':'sports',
  'admin.movies':'movies','content.movies':'movies','content.series':'movies','content.documentary':'movies',
  'content.kids':'kids','admin.kids':'kids','content.hbo':'hbo',
};

/** Đọc quyền của người xem, trả về hàm kiểm tra một nội dung có bị khoá không. */
export async function viewerAccess(db: Query, userId?: string) {
  const [permissions] = await db(`DECLARE @current TABLE(plan_id nvarchar(30),access_json nvarchar(200));
    INSERT @current SELECT p.id,p.access_json FROM dbo.subscriptions s JOIN dbo.plans p ON p.id=s.plan_id
      WHERE s.user_id=@uid AND s.status='active' AND s.starts_at<=SYSUTCDATETIME() AND s.expires_at>SYSUTCDATETIME();
    SELECT (SELECT id,code FROM dbo.categories WHERE is_visible=1 FOR JSON PATH) AS categories,
      (SELECT a.value AS [name] FROM @current p CROSS APPLY OPENJSON(p.access_json) a FOR JSON PATH) AS allowed,
      (SELECT DISTINCT channel_id AS id FROM dbo.plan_channels
       WHERE channel_id NOT IN (SELECT channel_id FROM dbo.plan_channels WHERE plan_id IN (SELECT plan_id FROM @current))
       FOR JSON PATH) AS locked`, { uid: userId ?? null });
  const allowed = new Set<string>(JSON.parse(permissions?.allowed ?? '[]').map((a:{name:string}) => a.name));
  const categories = new Map<number,string>(JSON.parse(permissions?.categories ?? '[]').map((c:{id:number;code:string}) => [c.id, c.code]));
  const channels = new Set<number>(JSON.parse(permissions?.locked ?? '[]').map((c:{id:number}) => c.id));

  return (categoryId: unknown, access?: string | null, channelId?: unknown) => {
    const category = categories.get(Number(categoryId));
    // Video có quyền xem riêng thì ưu tiên hơn quyền theo danh mục.
    const group = access === 'free' ? undefined : access ?? (category && requiredAccess[category]) ?? undefined;
    const locked = !category || (!!group && !allowed.has(group)) || (channelId !== undefined && channels.has(Number(channelId)));
    return { locked, group };
  };
}
