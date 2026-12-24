import { api, online, commit } from '../../remote';
import { Component, computed, inject } from '@angular/core';
import { I18nService } from '../../i18n/i18n.service';
import { IconComponent } from '../../shared/icon.component';
import { ContentService } from '../content.service';
import { LiveCardComponent } from './live-card/live-card.component';
import { RecentTableComponent } from './recent-table/recent-table.component';
import { UpcomingListComponent } from './upcoming-list/upcoming-list.component';
import { LIVE, UPCOMING, LiveEvent } from './dashboard.data';

@Component({
  selector: 'app-admin-dashboard',
  imports: [IconComponent, LiveCardComponent, UpcomingListComponent, RecentTableComponent],
  templateUrl: './admin-dashboard.component.html',
  styleUrl: './admin-dashboard.component.scss',
})
export class AdminDashboardComponent {
  protected i18n = inject(I18nService);
  t = this.i18n.t;
  live:LiveEvent | undefined = online ? undefined : LIVE;
  upcoming = online ? [] : UPCOMING;
  stats?: {customers:number;channels:number;videos:number;pendingOrders:number};

  orders: {id:number;userId:number;planId:string;total:number;status:string}[] = [];
  async decide(id:number,status:'active'|'cancelled') {
    if (!confirm(this.t(status==='active'?'packages.approve':'packages.reject')+' #'+id+'?')) return;
    await commit(async()=>{
      await api('subscriptions/'+id,'PATCH',{status});
      this.orders=this.orders.filter(o=>o.id!==id);
      if (this.stats) this.stats.pendingOrders=this.orders.length;
    });
  }

  constructor() {
    if (!online) return;
    void commit(async()=>{
      const data = await api<NonNullable<typeof this.stats> & { events: {title:string;channel:string;color:string;startsAt:string;endsAt:string}[] }>('dashboard');
      this.stats=data;
      this.orders=(await api<typeof this.orders>('admin/subscriptions')).filter(o=>o.status==='pending');
      const now=Date.now();
      const current=data.events.find(e=>Date.parse(e.startsAt)<=now);
      if (current) {
        const start=Date.parse(current.startsAt);
        this.live={...current,meta:'',progress:Math.round(100*(now-start)/(Date.parse(current.endsAt)-start))};
      }
      this.upcoming=data.events.filter(e=>Date.parse(e.startsAt)>now).map(e=>({...e,
        time:this.i18n.date(e.startsAt,{hour:'2-digit',minute:'2-digit',timeZone:'Asia/Ho_Chi_Minh'})}));
    });
  }
  private content = inject(ContentService);
  recent = computed(() => this.content.items().slice(0, 4));
  today = new Date().toISOString();
}
