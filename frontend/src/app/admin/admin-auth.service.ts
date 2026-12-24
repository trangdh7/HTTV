import { online, remote, signOut } from '../remote';
import { Injectable, signal } from '@angular/core';

const KEY = 'demo-admin';

/** Tài khoản admin mẫu của bản demo. */
export const DEMO_ADMIN = { email: 'admin@example.com', password: 'admin123' };

// Đăng nhập giả lập, tách riêng khỏi tài khoản người dùng. Kiểm tra ở trình duyệt
// nên KHÔNG bảo mật: khi có backend thật thì xác thực và phân quyền phải làm ở server.
@Injectable({ providedIn: 'root' })
export class AdminAuthService {
  private email = signal(online ? (remote.admin ? remote.user!.email : null) : sessionStorage.getItem(KEY));

  loggedIn = () => this.email() !== null;
  user = () => this.email();

  login(email: string, password: string): boolean {
    if (email !== DEMO_ADMIN.email || password !== DEMO_ADMIN.password) return false;
    sessionStorage.setItem(KEY, email);
    this.email.set(email);
    return true;
  }

  logout() {
    if (online) return void signOut();
    sessionStorage.removeItem(KEY);
    this.email.set(null);
  }
}
