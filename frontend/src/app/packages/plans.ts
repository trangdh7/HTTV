import type { Key } from '../i18n/types';

export interface Plan {
  id: string;
  name: Key;
  price: number;
  features: (Key | 'HBO GO')[];
}

// Giá và quyền lợi là dữ liệu mẫu, thay bằng dữ liệu thật khi có.
export const PLANS: Plan[] = [
  { id: 'co-ban', name: 'plan.basic', price: 79000, features: ['feature.local', 'feature.movies', 'feature.device1'] },
  { id: 'the-thao', name: 'plan.sport', price: 159000, features: ['feature.allBasic', 'feature.sports', 'feature.device2'] },
  { id: 'tron-goi', name: 'plan.full', price: 219000, features: ['feature.allSport', 'HBO GO', 'feature.device3'] },
];

export const DURATIONS = [
  { months: 1, discount: 0 },
  { months: 6, discount: 10 },
  { months: 12, discount: 20 },
];
