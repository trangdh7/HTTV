import type { User, Subscription } from './account/account.service';

declare const API_MODE: boolean;
export const online = typeof API_MODE !== 'undefined' && API_MODE;
const key = 'tv-api-tokens';
type Tokens = {accessToken:string; refreshToken:string};
let tokens: Tokens | null = online ? JSON.parse(sessionStorage.getItem(key) || 'null') : null;
let refreshing: Promise<void> | undefined;
export type Row = Record<string, any>;
export const remote = {
  user:null as (User & {role:string}) | null,
  subscription:null as Subscription | null,
  data:new Map<string,Row[]>(),
  admin:false,
};

function store(next: Tokens | null) {
  tokens=next;
  if (next) sessionStorage.setItem(key,JSON.stringify(next));
  else sessionStorage.removeItem(key);
}

export async function api<T = Row>(path:string, method='GET', body?:unknown, retry=true): Promise<T> {
  const file = body instanceof FormData;
  const res = await fetch('/api/'+path, {
    method, cache:'no-store',
    headers:{...(!file && {'Content-Type':'application/json'}),
      ...(tokens && {Authorization:'Bearer '+tokens.accessToken})},
    body:file ? body : JSON.stringify(body),
  });
  if (res.status===401 && retry && tokens && !path.startsWith('auth/')) {
    refreshing ??= api<Tokens>('auth/refresh','POST',{refreshToken:tokens.refreshToken},false)
      .then(store).catch(e=>{store(null); throw e;}).finally(()=>{refreshing=undefined;});
    await refreshing;
    return api<T>(path,method,body,false);
  }
  if (!res.ok) {
    const problem = await res.json().catch(()=>({}));
    throw new Error(problem.message || problem.errors?.[0]?.message || 'API HTTP '+res.status);
  }
  return res.status===204 ? undefined as T : res.json();
}

export async function signIn(data:object, register=false, admin=false) {
  const result = await api<Tokens & {user:{role:string}}>(register?'auth/register':'auth/login','POST',data);
  if (admin && result.user.role!=='admin') throw new Error('Cần quyền quản trị');
  store({accessToken:result.accessToken,refreshToken:result.refreshToken});
}
export async function signOut() {
  try { await api('users/me'); await api('auth/logout','POST'); }
  finally { store(null); location.assign(remote.admin?'/admin/login':'/'); }
}

export function rows<T>(name:string) { return remote.data.get(name) as T[]; }
export async function reload(name:string) {
  const adminLists = ['schedule','plans','home'];
  const path = remote.admin && adminLists.includes(name) ? 'admin/'+name :
    name + (remote.admin && ['categories','channels','videos'].includes(name) ? '?all=true' : '');
  const data = await api<Row[]>(path);
  remote.data.set(name,data);
  return data;
}

export async function initialize() {
  if (tokens) {
    try { remote.user = await api('users/me'); }
    catch (err) { if (tokens) throw err; }
  }
  remote.admin = location.pathname.startsWith('/admin') && remote.user?.role==='admin';
  const names = ['categories','channels','videos','schedule','plans'];
  if (remote.admin) names.push('campaigns','coupons');
  if (remote.user) names.push('watchlist','history','subscriptions');
  await Promise.all(names.map(reload));
  if (remote.user) remote.subscription = rows<Subscription & {status:string}>('subscriptions').find(s=>s.status==='active') ?? null;
  const home = await api(remote.admin?'admin/home':'home');
  remote.data.set('home',[home]);
}

export function category(id:unknown) {
  return rows<Row>('categories').find(r=>Number(r['id'])===Number(id))?.['code'] as string;
}
export function categoryId(code:string) {
  const row=rows<Row>('categories').find(r=>r['code']===(code==='admin.kids'?'content.kids':code));
  if (!row) throw new Error('Không tìm thấy danh mục');
  return Number(row['id']);
}
export async function upload(value?:string | Blob) {
  if (!value || (typeof value==='string' && !value.startsWith('data:'))) return value || null;
  const file = typeof value==='string' ? await (await fetch(value)).blob() : value;
  const form=new FormData();
  form.append('file',file);
  return (await api<{url:string}>('uploads','POST',form)).url;
}

export async function commit(action:()=>Promise<void>) {
  try { await action(); return true; }
  catch(e) { alert(e instanceof Error ? e.message : 'Lỗi API'); return false; }
}
