import { online, rows, reload, api, commit } from '../remote';
import { Injectable, signal } from '@angular/core';

export const DURATIONS = [1, 3, 12] as const;
export type Duration = typeof DURATIONS[number];
export const COVERS = {
  sport: { icon: 'trophy', color: '#76e7ce', position: '0%', label: 'plan.sport' },
  entertainment: { icon: 'video', color: '#d1a6ff', position: '50%', label: 'plan.entertainment' },
  complete: { icon: 'diamond', color: '#ffd580', position: '100%', label: 'plan.complete' },
} as const;

/** Nhóm nội dung mà gói có thể mở khoá. */
export const ACCESS = {
  sports: 'plan.accessSports',
  movies: 'plan.accessMovies',
  kids: 'plan.accessKids',
  hbo: 'plan.accessHbo',
} as const;
export type Access = keyof typeof ACCESS;

export interface Plan {
  id: string;
  name: string;
  prices: Record<Duration, number>;
  features: string[];
  visible: boolean;
  cover: keyof typeof COVERS;
  access: Access[];
}

const defaults: Plan[] = [
  { id: 'the-thao', name: 'plan.sport', cover: 'sport', visible: true, access: ['sports'],
    prices: { 1: 100000, 3: 270000, 12: 960000 },
    features: ['plan.sportChannels', 'plan.replay', 'plan.one'] },
  { id: 'giai-tri', name: 'plan.entertainment', cover: 'entertainment', visible: true, access: ['movies', 'kids', 'hbo'],
    prices: { 1: 60000, 3: 165000, 12: 600000 },
    features: ['plan.movies', 'plan.series', 'plan.one'] },
  { id: 'tron-goi', name: 'plan.complete', cover: 'complete', visible: true, access: ['sports', 'movies', 'kids', 'hbo'],
    prices: { 1: 140000, 3: 375000, 12: 1350000 },
    features: ['plan.channels', 'plan.library', 'plan.two'] },
];

const key = 'demo-plans-v1';
function load(): Plan[] {
  if (online) return rows<Plan>('plans');
  try {
    const data = JSON.parse(localStorage.getItem(key) ?? 'null');
    if (Array.isArray(data) && data.every(p => Object.hasOwn(COVERS, p.cover) &&
      Array.isArray(p.features) && DURATIONS.every(m => Number.isInteger(p.prices[m])))) {
      // Dữ liệu lưu từ trước chưa có mục này: lấy theo gói mẫu cùng ảnh bìa.
      return data.map(p => ({ ...p, access: p.access ?? defaults.find(d => d.cover === p.cover)!.access }));
    }
  } catch { /* Dùng dữ liệu mẫu khi bộ nhớ không khả dụng. */ }
  return defaults;
}

@Injectable({ providedIn: 'root' })
export class PlanService {
  private state = signal(load());
  items = this.state.asReadonly();

  save(plan: Plan) {
    const items = this.items();
    if (online) return commit(async()=>{
      const {id,...fields}=plan;
      const exists=items.some(p=>p.id===id);
      await api(exists?'plans/'+id:'plans',exists?'PUT':'POST',
        exists ? fields : {...fields,id:id.slice(0,30),sortOrder:items.length+1});
      await reload('plans');
      this.state.set(load());
    });
    const next = items.some(p => p.id === plan.id)
      ? items.map(p => p.id === plan.id ? plan : p)
      : [...items, plan];
    try {
      localStorage.setItem(key, JSON.stringify(next));
      this.state.set(next);
      return true;
    } catch { return false; }
  }
}
