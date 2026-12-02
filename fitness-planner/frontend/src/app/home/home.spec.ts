import { formatDate } from '@angular/common';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import type { ApexOptions } from 'apexcharts';
import { vi } from 'vitest';
import { LogEntry, PersonalBest, UserProfile, WeeklyPlan } from '../core/api.types';
import { Home } from './home';

const { createChart } = vi.hoisted(() => ({
  createChart: vi.fn<(element: HTMLElement, options: ApexOptions) => void>(),
}));

vi.mock('apexcharts/line', () => ({
  default: class {
    constructor(element: HTMLElement, options: ApexOptions) {
      createChart(element, options);
    }
    render() { return Promise.resolve(); }
    destroy() {}
  },
}));
vi.mock('apexcharts/features/keyboard', () => ({}));

describe('Home', () => {
  let fixture: ComponentFixture<Home>;
  let http: HttpTestingController;
  const originalScrollIntoView = Object.getOwnPropertyDescriptor(Element.prototype, 'scrollIntoView');

  const text = async (): Promise<string> => {
    await fixture.whenStable();
    return (fixture.nativeElement as HTMLElement).textContent ?? '';
  };

  beforeEach(() => {
    createChart.mockClear();
    Object.defineProperty(Element.prototype, 'scrollIntoView', { configurable: true, value: vi.fn() });
    vi.stubGlobal('matchMedia', (media: string) =>
      Object.assign(new EventTarget(), { matches: false, media }),
    );
    TestBed.configureTestingModule({
      imports: [Home],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(Home);
  });

  afterEach(() => {
    fixture.destroy();
    if (originalScrollIntoView) {
      Object.defineProperty(Element.prototype, 'scrollIntoView', originalScrollIntoView);
    } else {
      Reflect.deleteProperty(Element.prototype, 'scrollIntoView');
    }
    vi.unstubAllGlobals();
    http.verify();
  });

  function loadDashboard(
    profile: Partial<UserProfile> = {},
    entries: LogEntry[] = [],
    bests: PersonalBest[] = [],
    plan?: WeeklyPlan,
  ): void {
    http.expectOne('/api/profile').flush(profile);
    http.expectOne('/api/log').flush(entries);
    http.expectOne('/api/log/bests').flush(bests);
    const request = http.expectOne('/api/plan/current');
    if (plan) request.flush(plan);
    else request.flush({}, { status: 404, statusText: 'Not Found' });
  }

  it('reports dashboard request failures without polling for backend status', async () => {
    http.expectNone('/api/health');
    http.expectOne('/api/profile').flush('', { status: 502, statusText: 'Bad Gateway' });
    http.expectOne('/api/log').flush([]);
    http.expectOne('/api/log/bests').flush([]);
    http.expectOne('/api/plan/current').flush({}, { status: 404, statusText: 'Not Found' });
    expect(await text()).toContain('Some dashboard data could not be loaded.');
  });

  it('shows the saved profile, today’s split, and the heaviest logged weight in the PR table', async () => {
    const today = formatDate(new Date(), 'yyyy-MM-dd', 'en-US');
    loadDashboard({ name: 'Jordan', weight_kg: 74, height_cm: 176 }, [], [
      { exercise: 'Squat', date: '2026-11-30', best_weight_kg: 90 },
    ], {
      week_of: today,
      sessions: [{
        start: today + 'T08:00:00',
        end: today + 'T09:00:00',
        focus: 'Legs',
        exercises: [{ name: 'Squat', activity_type: 'strength', sets: 3, reps: 5 }],
      }],
      notes: [],
    });

    const page = await text();
    const home = fixture.nativeElement as HTMLElement;
    expect(home.querySelector('h1')?.textContent).toBe('Home');
    expect(page).toContain('163.1 lb');
    expect(page).toContain('5 ft 9.3 in');
    expect(page).toContain('Day 1 · Legs');
    expect(home.querySelector('.today-workout li')?.textContent).toBe('Squat (3 × 5)');
    const record = Array.from(home.querySelectorAll('.records tbody td'), (cell) => cell.textContent);
    expect(record).toEqual(['Squat', '198.42', '2026-11-30']);
  });

  it('shows the highest estimated max each day and updates the plot after submitting an exercise', async () => {
    loadDashboard({}, [
      { id: 1, exercise: 'Bench press', sets: 2, reps: 1, weight_kg: 95, date: '2026-11-30' },
      { id: 2, exercise: 'bench  press', sets: 2, reps: 6, weight_kg: 85, date: '2026-11-30' },
      { id: 3, exercise: 'Bench press', sets: 1, reps: 1, weight_kg: 100, date: '2026-11-29' },
      { id: 4, exercise: 'Squat', sets: 1, reps: 3, weight_kg: 120, date: '2026-11-30' },
      { id: 5, exercise: 'Run', sets: 1, reps: 1, weight_kg: null, date: '2026-11-30' },
      { id: 6, exercise: 'Bench press', sets: 1, reps: 1, weight_kg: 105, date: '2026-12-02' },
    ]);
    await fixture.whenStable();
    const page = fixture.nativeElement as HTMLElement;
    expect(page.querySelector('details')).toBeNull();
    await vi.waitFor(() => expect(createChart).toHaveBeenCalledTimes(1));
    expect(createChart).toHaveBeenLastCalledWith(page.querySelector('.plot'), expect.objectContaining({
      series: [
        {
          name: 'Estimated 1RM (lb)',
          data: [
            { x: Date.UTC(2026, 10, 29), y: 220.5 },
            { x: Date.UTC(2026, 10, 30), y: 224.9 },
            { x: Date.UTC(2026, 11, 1), y: null },
            { x: Date.UTC(2026, 11, 2), y: 231.5 },
          ],
        },
        {
          name: 'Gap in workout history',
          data: [
            { x: Date.UTC(2026, 10, 30), y: 224.9 },
            { x: Date.UTC(2026, 11, 2), y: 231.5 },
          ],
        },
      ],
      stroke: expect.objectContaining({ dashArray: [0, '0 7'] }),
    }));

    page.querySelector<HTMLElement>('[role="combobox"]')!.click();
    await fixture.whenStable();
    const options = Array.from(page.querySelectorAll<HTMLElement>('[role="option"]'));
    expect(options.map((option) => option.textContent?.trim())).toEqual(['Bench press', 'Squat']);
    options[1].click();
    await fixture.whenStable();
    expect(createChart).toHaveBeenCalledTimes(1);

    page.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
    await fixture.whenStable();
    await vi.waitFor(() => expect(createChart).toHaveBeenCalledTimes(2));
    expect(createChart).toHaveBeenLastCalledWith(page.querySelector('.plot'), expect.objectContaining({
      series: [{ name: 'Estimated 1RM (lb)', data: [{ x: Date.UTC(2026, 10, 30), y: 291 }] }],
    }));
  });
});
