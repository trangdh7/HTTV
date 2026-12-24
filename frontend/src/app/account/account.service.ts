import { online, remote, signOut } from '../remote';
import { Injectable, effect, signal } from '@angular/core';

export interface Subscription {
  planId: string;
  months: number;
  expires: string;
}

export interface User {
  name: string;
  email: string;
  phone: string;
}

interface Account {
  loggedIn: boolean;
  user: User;
  subscription: Subscription | null;
}

const KEY = 'demo-account';
const SAMPLE_USER: User = { name: 'Khách hàng K+', email: 'khachhang@example.com', phone: '0900 000 000' };

// Tài khoản giả lập, lưu trên trình duyệt. Chưa có đăng nhập thật.
@Injectable({ providedIn: 'root' })
export class AccountService {
  private state = signal<Account>(online ? { loggedIn:!!remote.user, user:remote.user ?? SAMPLE_USER, subscription:remote.subscription } : this.load());

  constructor() {
    if (!online) effect(() => localStorage.setItem(KEY, JSON.stringify(this.state())));
  }

  loggedIn = () => this.state().loggedIn;
  user = () => this.state().user;
  subscription = () => this.state().subscription;

  // Bản demo: chấp nhận mọi mật khẩu hợp lệ và không lưu mật khẩu.
  login(email: string) {
    this.state.update((s) =>
      s.user.email === email
        ? { ...s, loggedIn: true }
        : { loggedIn: true, user: { name: email.split('@')[0], email, phone: '' }, subscription: null },
    );
  }

  register(user: User) {
    this.state.set({ loggedIn: true, user, subscription: null });
  }

  logout() {
    if (online) return void signOut();
    this.state.update((s) => ({ ...s, loggedIn: false }));
  }

  subscribe(planId: string, months: number) {
    const expires = new Date();
    expires.setMonth(expires.getMonth() + months);
    this.state.update((s) => ({ ...s, subscription: { planId, months, expires: expires.toISOString() } }));
  }

  private load(): Account {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null');
      if (saved) return { user: SAMPLE_USER, ...saved };
    } catch {
      // Dữ liệu hỏng thì dùng mặc định.
    }
    return { loggedIn: false, user: SAMPLE_USER, subscription: null };
  }
}
