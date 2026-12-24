import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AccountService } from '../account/account.service';
import { AccessService } from './access';

describe('AccessService', () => {
  const clear = () => ['demo-account', 'demo-plans-v1'].forEach(k => localStorage.removeItem(k));
  beforeEach(() => {
    clear();
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
  });
  afterEach(clear);

  const match = { title: 'Man City – Liverpool', meta: 'K+SPORT1 · content.epl', color: '' };
  const movie = { title: 'x', meta: 'K+CINE', color: '' };

  it('only opens the content included in the subscribed plan', () => {
    const rights = TestBed.inject(AccessService);
    const account = TestBed.inject(AccountService);
    expect(rights.missing(match)).toBe('sports');

    account.login('a@example.com');
    account.subscribe('the-thao', 1);
    expect(rights.missing(match)).toBeUndefined();
    expect(rights.missing(movie)).toBe('movies');

    account.subscribe('giai-tri', 1);
    expect(rights.missing(match)).toBe('sports');
    expect(rights.missing(movie)).toBeUndefined();
  });
});
