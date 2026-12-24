import { bootstrapApplication } from '@angular/platform-browser';
import { appConfig } from './app/app.config';
import { AppComponent } from './app/app.component';

import { online, initialize } from './app/remote';

async function start() {
  if (online) await initialize();
  await bootstrapApplication(AppComponent, appConfig);
}
start().catch(err => {
  console.error(err);
  document.body.textContent = 'Không tải được ứng dụng. Kiểm tra API và SQL Server rồi tải lại trang.';
});
