import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { vi } from 'vitest';
import { App } from './app';
import { appConfig } from './app.config';
import { UserProfile } from './core/api.types';
import { ProfileService } from './profile/profile.service';

describe('App', () => {
  beforeEach(() => {
    vi.stubGlobal('matchMedia', (media: string) =>
      Object.assign(new EventTarget(), { matches: false, media }),
    );
    TestBed.configureTestingModule({
      imports: [App],
      providers: [...appConfig.providers, provideHttpClientTesting()],
    });
  });

  afterEach(() => vi.unstubAllGlobals());

  for (const path of ['/', '/no-such-page']) {
    it(`shows the home page at ${path}`, async () => {
      const fixture = TestBed.createComponent(App);
      fixture.detectChanges();
      await TestBed.inject(Router).navigateByUrl(path);
      const http = TestBed.inject(HttpTestingController);
      http.expectNone('/api/health');
      http.expectOne('/api/profile').flush({ name: 'Jordan', weight_kg: null, height_cm: null });
      http.expectOne('/api/log').flush([]);
      http.expectOne('/api/log/bests').flush([]);
      http.expectOne('/api/plan/current').flush({}, { status: 404, statusText: 'Not Found' });
      await fixture.whenStable();

      const page = fixture.nativeElement as HTMLElement;
      expect(page.querySelector('main h1')?.textContent).toBe('Home');
      expect(page.querySelector('nav .p-menubar-end .profile-name')?.textContent).toBe('Jordan');
      expect(page.querySelector('main')?.textContent).not.toContain('Jordan');
    });
  }

  it('shows the profile page at /profile, with links to every page', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await TestBed.inject(Router).navigateByUrl('/profile');
    const http = TestBed.inject(HttpTestingController);
    const profile: UserProfile = {
      name: null,
      height_cm: null,
      weight_kg: null,
      experience: null,
      goals: [],
      workout_days: null,
      session_minutes: null,
      split_preference: null,
      equipment: [],
      injuries: [],
      health_notes: null,
      dietary_preferences: [],
      dietary_restrictions: [],
    };
    http.expectOne('/api/profile').flush(profile);
    await fixture.whenStable();

    const page = fixture.nativeElement as HTMLElement;
    expect(page.querySelector('main h1')?.textContent).toBe('Your profile');
    const links = Array.from(page.querySelectorAll('nav p-menubar a[href]'));
    expect(links.map((link) => link.getAttribute('href'))).toEqual(['/', '/profile', '/plan', '/log']);
    const icons = links.map((link) => link.querySelector('.pi')?.className);
    expect(icons[0]).toContain('pi-home');
    expect(icons[1]).toContain('pi-user');
    expect(icons[2]).toContain('pi-pencil');
    expect(icons[3]).toContain('pi-stopwatch');
    const currentLinks = links.filter((link) => link.getAttribute('aria-current') === 'page');
    expect(currentLinks.map((link) => link.getAttribute('href'))).toEqual(['/profile']);
    expect(page.ownerDocument.getElementById('p-license-host')).toBeNull();

    const saved = { ...profile, name: 'Jordan' };
    TestBed.inject(ProfileService).saveProfile(saved).subscribe();
    http.expectOne({ method: 'PUT', url: '/api/profile' }).flush(saved);
    await fixture.whenStable();
    expect(page.querySelector('nav .p-menubar-end .profile-name')?.textContent).toBe('Jordan');
  });

  it('shows the plan page at /plan', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await TestBed.inject(Router).navigateByUrl('/plan');
    const http = TestBed.inject(HttpTestingController);
    http.expectOne('/api/profile').flush({ name: null });
    http
      .expectOne('/api/plan/current')
      .flush({ error: 'No plan yet', detail: null }, { status: 404, statusText: 'Not Found' });
    await fixture.whenStable();

    const page = fixture.nativeElement as HTMLElement;
    expect(page.querySelector('main h1')?.textContent).toMatch(/^weekly plan$/i);
  });

  it('shows the workout log page at /log', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await TestBed.inject(Router).navigateByUrl('/log');
    const http = TestBed.inject(HttpTestingController);
    http.expectOne('/api/profile').flush({ name: 'Jordan' });
    http.expectOne('/api/exercises').flush(['Squat']);
    http.expectOne('/api/plan/current').flush({}, { status: 404, statusText: 'Not Found' });
    http.expectOne('/api/log').flush([]);
    http.expectOne('/api/log/bests').flush([]);
    await fixture.whenStable();

    const page = fixture.nativeElement as HTMLElement;
    expect(page.querySelector('main h1')?.textContent).toBe('Workout log');
    expect(page.querySelector('nav .p-menubar-end .profile-name')?.textContent).toBe('Jordan');
  });
});
