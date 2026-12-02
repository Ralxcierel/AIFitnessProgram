import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Home } from './home';

const now = new Date();
const isoDay = (date: Date): string => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
const today = isoDay(now);
const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7), 12);
const ENTRY = { id: 1, date: today, exercise: 'Squat', sets: 3, reps: 8, weight_kg: 50 };
const BEST = { exercise: 'Squat', best_weight_kg: 50, date: today };
const PLAN = {
  week_of: isoDay(monday),
  sessions: [{ start: `${today}T08:00:00`, end: `${today}T09:00:00`, focus: 'Lower body', exercises: [{ name: 'Squat', activity_type: 'strength', sets: 3, reps: 8 }] }],
  notes: [],
};

describe('Home', () => {
  let fixture: ComponentFixture<Home>;
  let http: HttpTestingController;

  const page = (): HTMLElement => fixture.nativeElement as HTMLElement;
  const text = async (): Promise<string> => {
    await fixture.whenStable();
    fixture.detectChanges();
    return page().textContent ?? '';
  };
  const loadDashboard = (plan: typeof PLAN | null = PLAN, entries = [ENTRY]): void => {
    http.expectOne('/api/health').flush({ status: 'ok' });
    http.expectOne('/api/log').flush(entries);
    http.expectOne('/api/log/bests').flush([BEST]);
    http.expectOne('/api/exercises').flush(['Squat', 'Push-up']);
    if (plan === null) http.expectOne('/api/plan/current').flush({ detail: 'No plan' }, { status: 404, statusText: 'Not Found' });
    else http.expectOne('/api/plan/current').flush(plan);
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [Home],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(Home);
  });

  afterEach(() => http.verify());

  it('shows the system status, today's workout, progress, and personal records', async () => {
    loadDashboard();
    const shown = await text();
    expect(shown).toContain('System ok');
    expect(shown).toContain('Lower body');
    expect(shown).toContain('Exercise progress');
    expect(shown).toContain('Top weight (kg)');
    expect(shown).toContain('50');
    expect(shown).toContain('Personal records');
    expect(shown).toContain('Squat');
  });


  it('updates the progress chart when another exercise is selected', async () => {
    const pushUp = { id: 2, date: today, exercise: 'Push-up', sets: 2, reps: 15, weight_kg: null };
    loadDashboard(PLAN, [ENTRY, pushUp]);
    await text();
    const selector = page().querySelector('.exercise-picker select') as HTMLSelectElement;
    selector.value = 'Push-up';
    selector.dispatchEvent(new Event('change'));
    expect(await text()).toContain('Total reps');
    expect(page().querySelector('.chart-summary')?.textContent).toContain('30');
  });

  it('shows a rest day when the current plan has no session today', async () => {
    loadDashboard({ ...PLAN, sessions: [] });
    expect(await text()).toContain('Rest day');
  });

  it('asks the user to create a plan when none is saved', async () => {
    loadDashboard(null);
    expect(await text()).toContain('No workout plan yet');
  });

  it('shows the backend connection error', async () => {
    http.expectOne('/api/health').error(new ProgressEvent('error'));
    http.expectOne('/api/log').flush([]);
    http.expectOne('/api/log/bests').flush([]);
    http.expectOne('/api/exercises').flush(['Squat']);
    http.expectOne('/api/plan/current').flush({ detail: 'No plan' }, { status: 404, statusText: 'Not Found' });
    expect(await text()).toContain('Backend offline');
  });
});
