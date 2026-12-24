import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Show, ShowInput } from './show';

@Injectable({ providedIn: 'root' })
export class ShowService {
  private http = inject(HttpClient);

  list(q = '', genre = '') {
    return this.http.get<Show[]>('/api/shows', { params: { q, genre } });
  }
  genres() {
    return this.http.get<string[]>('/api/genres');
  }
  get(id: string) {
    return this.http.get<Show>(`/api/shows/${id}`);
  }
  save(input: ShowInput, id?: string) {
    return id
      ? this.http.put<Show>(`/api/shows/${id}`, input)
      : this.http.post<Show>('/api/shows', input);
  }
  remove(id: number) {
    return this.http.delete<void>(`/api/shows/${id}`);
  }
}
