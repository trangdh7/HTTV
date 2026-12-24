import { online, remote, rows, reload, api, commit } from '../remote';
import { Injectable, signal } from '@angular/core';

export interface Campaign {
  id: string;
  name: string;
  plan: string;
  start: string;
  end: string;
  percent: boolean;
  amount: number;
  cap: number;
  first: boolean;
  automatic: boolean;
  icon: 'trophy' | 'gift' | 'flag' | 'video';
}

export interface Coupon {
  id: string;
  campaign: string;
  code: string;
  recipient: string;
  limit: number;
  perUser: number;
  used: number;
  paused: boolean;
  accounts: string[];
}

interface Promotions {
  campaigns: Campaign[];
  coupons: Coupon[];
  subscribers: string[];
}

export function day(offset = 0) {
  // Ngày theo giờ Việt Nam, bao gồm cả ngày kết thúc.
  return new Date(Date.now() + (offset * 24 + 7) * 3600000).toISOString().slice(0, 10);
}

const key = 'demo-promotions-v1';

function sample(): Promotions {
  const common = { cap: 0, automatic: false, first: false };
  const campaigns: Campaign[] = [
    { ...common, id: 'season', name: 'promo.season', plan: 'the-thao', start: day(-8), end: day(8), percent: true, amount: 20, cap: 50000, first: true, icon: 'trophy' },
    { ...common, id: 'gift', name: 'promo.gift', plan: '', start: day(-22), end: day(8), percent: false, amount: 30000, icon: 'gift' },
    { ...common, id: 'holiday', name: 'promo.holiday', plan: 'tron-goi', start: day(9), end: day(11), percent: true, amount: 15, automatic: true, icon: 'flag' },
    { ...common, id: 'film', name: 'promo.film', plan: 'giai-tri', start: day(-8), end: day(-6), percent: false, amount: 10000, icon: 'video' },
  ];
  function coupon(campaign: string, code: string, limit: number, used: number, recipient = '', paused = false): Coupon {
    return { id: code, campaign, code, limit, used, recipient, paused, perUser: 1, accounts: [] };
  }
  return { campaigns, subscribers: [], coupons: [
    coupon('season', 'CHAO20', 1000, 248), coupon('gift', 'TANG30K', 1, 0, 'TV0028'),
    coupon('season', 'BONGDA20', 250, 0, '', true), coupon('gift', 'QUA30K', 1, 1, 'TV0016'),
    coupon('film', 'PHIM10', 50, 18),
  ] };
}

function load(): Promotions {
  if (online) {
    if (!remote.admin) return {campaigns:[],coupons:[],subscribers:[]};
    const campaigns = rows<Campaign>('campaigns').map(c=>({...c,id:String(c.id),plan:c.plan ?? '',
      start:c.start.slice(0,10),end:c.end.slice(0,10),amount:Number(c.amount),cap:Number(c.cap)}));
    const coupons = rows<Coupon & {active:boolean}>('coupons').map(k=>({...k,id:String(k.id),campaign:String(k.campaign),
      recipient:k.recipient ?? '',paused:!k.active,limit:k.limit ?? 99999999,accounts:[]}));
    return {campaigns,coupons,subscribers:[]};
  }
  try {
    const data = JSON.parse(localStorage.getItem(key) ?? 'null');
    if (Array.isArray(data?.campaigns) && Array.isArray(data.coupons) && Array.isArray(data.subscribers)) return data;
  } catch { /* Bản demo vẫn mở được khi trình duyệt chặn bộ nhớ. */ }
  return sample();
}

function upsert<T extends {id: string}>(rows: T[], item: T) {
  return rows.some(r => r.id === item.id) ? rows.map(r => r.id === item.id ? item : r) : [item, ...rows];
}

@Injectable({ providedIn: 'root' })
export class PromotionService {
  private state = signal(load());
  campaigns = () => this.state().campaigns;
  coupons = () => this.state().coupons;
  campaign = (id: string) => this.campaigns().find(c => c.id === id)!;

  private persist(data: Promotions) {
    try {
      localStorage.setItem(key, JSON.stringify(data));
      this.state.set(data);
      return true;
    } catch { return false; }
  }

  private async write(path:string,id:string,data:object) {
    return commit(async()=>{
      const exists=/^[0-9]+$/.test(id);
      await api(exists ? path+'/'+id : path,exists?'PUT':'POST',data);
      await reload(path);
      this.state.set(load());
    });
  }

  saveCampaign(c: Campaign) {
    if (online) {
      const {id,...data}=c;
      return this.write('campaigns',id,{...data,plan:c.plan || null});
    }
    if (c.automatic && this.coupons().some(k => k.campaign === c.id)) return false;
    return this.persist({ ...this.state(), campaigns: upsert(this.campaigns(), c) });
  }

  validCode(code: string, id: string) {
    return /^[A-Z0-9-]{4,24}$/.test(code) && !this.coupons().some(c => c.code === code && c.id !== id);
  }

  saveCoupon(c: Coupon) {
    if (online) return this.write('coupons',c.id,{code:c.code,campaign:Number(c.campaign),active:!c.paused,
      recipient:c.recipient || null,limit:c.limit,perUser:c.perUser});
    if (!this.validCode(c.code, c.id) || this.campaign(c.campaign).automatic ||
        c.limit < c.used || c.perUser > c.limit || c.perUser < 1) return false;
    return this.persist({ ...this.state(), coupons: upsert(this.coupons(), c) });
  }

  period(c: Campaign) {
    const now = day();
    return now < c.start ? 'upcoming' : now > c.end ? 'ended' : 'active';
  }

  status(c: Coupon) {
    const period = this.period(this.campaign(c.campaign));
    if (period !== 'active') return period === 'ended' ? 'expired' : 'upcoming';
    return c.used >= c.limit ? 'spent' : c.paused ? 'paused' : 'available';
  }

  quote(plan: string, price: number, code: string, email: string, subscribed: boolean) {
    const account = email.toLowerCase();
    const coupon = this.coupons().find(c => c.code === code);
    if (code && (!coupon || this.status(coupon) !== 'available' ||
        (coupon.recipient && coupon.recipient.toLowerCase() !== account) ||
        coupon.accounts.filter(a => a === account).length >= coupon.perUser)) return 0;
    const offers = coupon ? [this.campaign(coupon.campaign)] : this.campaigns().filter(c => c.automatic);
    return offers.reduce((best, c) => {
      if (this.period(c) !== 'active' || (c.plan && c.plan !== plan) ||
          (c.first && (subscribed || this.state().subscribers.includes(account)))) return best;
      const amount = c.percent ? Math.round(price * c.amount / 100) : c.amount;
      return Math.max(best, Math.min(price, amount, c.cap || price));
    }, 0);
  }

  redeem(plan: string, price: number, code: string, email: string, subscribed: boolean) {
    if (code && !this.quote(plan, price, code, email, subscribed)) return false;
    const account = email.toLowerCase();
    const subscribers = [...new Set([...this.state().subscribers, account])];
    const coupons = this.coupons().map(c => c.code !== code ? c :
      { ...c, used: c.used + 1, accounts: [...c.accounts, account] });
    return this.persist({ ...this.state(), subscribers, coupons });
  }
}
