import { inject } from '@angular/core';
import { Route, Routes } from '@angular/router';
import { ProfileComponent } from './account/profile.component';
import { ForgotPasswordComponent } from './auth/forgot-password.component';
import { LoginComponent } from './auth/login.component';
import { RegisterComponent } from './auth/register.component';
import { ChannelWatchComponent } from './channels/channel-watch.component';
import { ChannelsComponent } from './channels/channels.component';
import { HboComponent } from './hbo/hbo.component';
import { HomeComponent } from './home/home.component';
import { I18nService } from './i18n/i18n.service';
import { LANGUAGES } from './i18n/languages';
import { Page } from './i18n/pages';
import { PackagesComponent } from './packages/packages.component';
import { SearchComponent } from './search/search.component';
import { ShowDetailComponent } from './shows/show-detail.component';
import { ShowFormComponent } from './shows/show-form.component';
import { ShowListComponent } from './shows/show-list.component';
import { TvComponent } from './tv/tv.component';
import { WatchlistComponent } from './watchlist/watchlist.component';

// Đường dẫn của từng trang nằm trong file ngôn ngữ (khoá 'route.*').
// Thứ tự quan trọng: 'showNew' phải đứng trước 'show'.
const PAGES: Record<Page, Route> = {
  home: { component: HomeComponent },
  tv: { component: TvComponent },
  channels: { component: ChannelsComponent },
  channel: { component: ChannelWatchComponent },
  hbo: { component: HboComponent },
  watchlist: { component: WatchlistComponent },
  search: { component: SearchComponent },
  packages: { component: PackagesComponent },
  login: { component: LoginComponent },
  register: { component: RegisterComponent },
  forgot: { component: ForgotPasswordComponent },
  profile: { component: ProfileComponent },
  profilePlan: { component: ProfileComponent, data: { tab: 'goi' } },
  shows: { component: ShowListComponent },
  showNew: { component: ShowFormComponent },
  show: { component: ShowDetailComponent },
  showEdit: { component: ShowFormComponent },
};

/** Mỗi đường dẫn một route. Đường dẫn dùng chung cho nhiều ngôn ngữ thì không ép đổi ngôn ngữ. */
function localized(page: Page, route: Route): Routes {
  const paths = LANGUAGES.map((l) => l.messages.route[page]);
  return [...new Set(paths)].map((path) => {
    const owners = LANGUAGES.filter((l) => l.messages.route[page] === path);
    return { ...route, path, data: { ...route.data, page, lang: owners.length === 1 ? owners[0].code : undefined } };
  });
}

const toHome = () => inject(I18nService).link('home');

export const routes: Routes = [
  ...(Object.keys(PAGES) as Page[]).flatMap((page) => localized(page, PAGES[page])),
  // Khu vực admin có router riêng, chỉ tải khi vào /admin.
  { path: 'admin', loadChildren: () => import('./admin/admin.routes').then((m) => m.ADMIN_ROUTES) },
  { path: '', pathMatch: 'full', redirectTo: toHome },
  { path: '**', redirectTo: toHome },
];
