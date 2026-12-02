import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { vi } from 'vitest';
import { LogEntry, PersonalBest } from '../core/api.types';
import { LogPage, today, workoutDateRange } from './log-page';

const SQUAT: LogEntry = {
  id: 1,
  date: '2026-11-20',
  exercise: 'Squat',
  sets: 3,
  reps: 5,
  weight_kg: 60,
};
const PUSH_UP: LogEntry = {
  id: 2,
  date: '2026-11-21',
  exercise: 'Push-up',
  sets: 3,
  reps: 15,
  weight_kg: null,
};
const BEST: PersonalBest = { exercise: 'Squat', best_weight_kg: 60, date: '2026-11-20' };

describe('today', () => {
  it('formats the date as YYYY-MM-DD in local time', () => {
    expect(today(new Date(2026, 0, 5, 23, 30))).toBe('2026-01-05');
  });
});

describe('workoutDateRange', () => {
  it('uses local dates and moves a leap-day cutoff back to February 28', () => {
    expect(workoutDateRange(new Date(2028, 1, 29, 23, 30))).toEqual({
      min: '2023-02-28',
      max: '2028-02-29',
    });
  });
});

describe('LogPage', () => {
  let fixture: ComponentFixture<LogPage>;
  let http: HttpTestingController;

  const page = (): HTMLElement => fixture.nativeElement as HTMLElement;
  const text = async (): Promise<string> => {
    await fixture.whenStable();
    return page().textContent ?? '';
  };
  const field = (id: string): HTMLInputElement =>
    page().querySelector(`#${id}`) as HTMLInputElement;
  const exerciseField = (): HTMLSelectElement =>
    page().querySelector('#exercise') as HTMLSelectElement;
  const type = (id: string, value: string): void => {
    if (id === 'exercise') {
      exerciseField().value = value;
      exerciseField().dispatchEvent(new Event('change'));
      return;
    }
    field(id).value = value;
    field(id).dispatchEvent(new Event('input'));
  };
  const submit = (): void => {
    (page().querySelector('form') as HTMLFormElement).dispatchEvent(new Event('submit'));
  };
  const answerLoad = async (entries: LogEntry[], bests: PersonalBest[]): Promise<void> => {
    answerMissingPlan();
    http.expectOne({ method: 'GET', url: '/api/log' }).flush(entries);
    http.expectOne('/api/log/bests').flush(bests);
    await fixture.whenStable();
  };
  const answerMissingPlan = (): void => {
    for (const request of http.match('/api/plan/current')) {
      request.flush({}, { status: 404, statusText: 'Not Found' });
    }
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [LogPage],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(LogPage);
    http.expectOne('/api/exercises').flush(['Squat', 'Push-up', 'Deadlift']);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    http.verify();
  });

  it('starts with today in the date field', async () => {
    await answerLoad([], []);
    expect(field('date').value).toBe(today());
    const { min, max } = workoutDateRange();
    expect(field('date').min).toBe(min);
    expect(field('date').max).toBe(max);
  });

  it('accepts the five-year cutoff and refuses older, future, and five-digit dates', async () => {
    await answerLoad([], []);
    type('exercise', 'Squat');
    type('sets', '3');
    type('reps', '5');

    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    for (const date of ['1900-01-01', today(tomorrow), '10000-01-01']) {
      type('date', date);
      submit();
      http.expectNone({ method: 'POST', url: '/api/log' });
      expect(await text()).toContain('Pick a date from');
    }

    const { min } = workoutDateRange();
    type('date', min);
    submit();
    const request = http.expectOne({ method: 'POST', url: '/api/log' });
    expect(request.request.body.date).toBe(min);
    request.flush({ ...SQUAT, date: min });
    await answerLoad([], []);
  });

  it('filters pasted or dropped values for the numeric workout fields', async () => {
    await answerLoad([], []);
    for (const [id, value, allowed] of [
      ['sets', '3', true],
      ['reps', '1.5', false],
      ['weight_lb', '62.5', true],
      ['weight_lb', '1e2', false],
      ['weight_lb', '60 lb', false],
      ['weight_lb', '0.5.2', false],
    ] as const) {
      for (const [kind, data] of [['paste', 'clipboardData'], ['drop', 'dataTransfer']] as const) {
        const event = new Event(kind, { cancelable: true });
        Object.defineProperty(event, data, { value: { getData: () => value } });
        expect(field(id).dispatchEvent(event)).toBe(allowed);
      }
    }
  });

  it('shows empty messages when nothing is logged', async () => {
    await answerLoad([], []);
    const shown = await text();
    expect(shown).toContain('Nothing logged yet.');
    expect(shown).toContain('No personal bests yet.');
    expect(shown).toContain('No plan yet.');
  });

  it('shows exercises and targets from the saved weekly plan', async () => {
    http.expectOne('/api/plan/current').flush({
      week_of: '2026-11-30',
      sessions: [{
        start: '2026-11-30T08:00:00',
        end: '2026-11-30T09:00:00',
        focus: 'Legs',
        exercises: [{ name: 'Squat', activity_type: 'strength', sets: 3, reps: 5 }],
      }],
      notes: [],
    });
    await answerLoad([], []);
    const plan = page().querySelector('.current-plan');
    expect(plan?.querySelector('h3')?.textContent).toContain('Mon, Nov 30 · Legs');
    expect(plan?.querySelector('li')?.textContent).toBe('Squat (3 × 5)');
    expect(plan?.querySelector('a')?.getAttribute('href')).toBe('/plan');
    const groups = Array.from(exerciseField().querySelectorAll('optgroup'), (group) => ({
      label: group.label,
      exercises: Array.from(group.children, (option) => option.textContent),
    }));
    expect(groups).toEqual([
      { label: 'In Plan', exercises: ['Squat'] },
      { label: 'Out of Plan', exercises: ['Push-up', 'Deadlift'] },
    ]);
  });

  it('shows the entries and the bests', async () => {
    await answerLoad([PUSH_UP, SQUAT], [BEST]);
    const cells = (selector: string): string[][] =>
      Array.from(page().querySelectorAll(`${selector} tbody tr`)).map((row) =>
        Array.from(row.querySelectorAll('td')).map((cell) => cell.textContent?.trim() ?? ''),
      );
    expect(cells('table.entries').map((row) => row.slice(0, 5))).toEqual([
      ['2026-11-21', 'Push-up', '3', '15', '—'],
      ['2026-11-20', 'Squat', '3', '5', '132.28'],
    ]);
    expect(cells('table.bests')).toEqual([['Squat', '132.28', '2026-11-20']]);
  });

  it('edits a saved entry in the form and reloads history and bests', async () => {
    await answerLoad([SQUAT], [BEST]);
    page().querySelector<HTMLButtonElement>('.edit-entry')!.click();
    await fixture.whenStable();
    expect(page().querySelector('#add-title')?.textContent).toBe('Edit Workout Entry');
    expect(exerciseField().value).toBe('Squat');
    expect(field('weight_lb').value).toBe('132.28');

    type('weight_lb', '72.5');
    submit();
    const request = http.expectOne({ method: 'PUT', url: '/api/log/1' });
    expect(request.request.body).toEqual({ ...SQUAT, id: null, weight_kg: 32.885446825 });
    const saved = { ...SQUAT, weight_kg: 32.885446825 };
    request.flush(saved);
    await answerLoad([saved], [{ ...BEST, best_weight_kg: saved.weight_kg }]);
    expect(page().querySelector('#add-title')?.textContent).toBe('Create Workout Entry');
    expect(page().querySelector('table.entries')?.textContent).toContain('72.5');
    expect(page().querySelector('table.bests')?.textContent).toContain('72.5');
  });

  it('can edit a saved exercise and date outside the current catalog and date range', async () => {
    const old = { ...SQUAT, exercise: 'Custom lift', date: '2010-01-01' };
    await answerLoad([old], []);
    page().querySelector<HTMLButtonElement>('.edit-entry')!.click();
    await fixture.whenStable();
    expect(exerciseField().value).toBe(old.exercise);
    expect(field('date').value).toBe(old.date);
    type('reps', '8');
    submit();
    const request = http.expectOne({ method: 'PUT', url: '/api/log/1' });
    expect(request.request.body).toEqual({ ...old, id: null, reps: 8 });
    request.flush({ ...old, reps: 8 });
    await answerLoad([{ ...old, reps: 8 }], []);
  });

  it('only deletes on confirmation and refreshes history and bests', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true);
    await answerLoad([SQUAT, PUSH_UP], [BEST]);
    const button = page().querySelector<HTMLButtonElement>('.delete-entry')!;
    button.click();
    expect(confirm).toHaveBeenCalledWith('Delete Squat from 2026-11-20 (3 sets × 5 reps at 132.28 lb)?');
    http.expectNone({ method: 'DELETE' });

    button.click();
    http.expectOne({ method: 'DELETE', url: '/api/log/1' }).flush(null, { status: 204, statusText: 'No Content' });
    await answerLoad([PUSH_UP], []);
    expect(await text()).toContain('Deleted Squat.');
    expect(page().querySelector('table.entries')?.textContent).toContain('Push-up');
    expect(page().querySelector('table.entries')?.textContent).not.toContain('Squat');
    expect(page().querySelector('table.bests')).toBeNull();
  });

  it('refreshes history when an entry being edited was already removed', async () => {
    await answerLoad([SQUAT], [BEST]);
    page().querySelector<HTMLButtonElement>('.edit-entry')!.click();
    await fixture.whenStable();
    submit();
    http.expectOne({ method: 'PUT', url: '/api/log/1' }).flush(
      { error: 'Workout entry not found', detail: null },
      { status: 404, statusText: 'Not Found' },
    );
    await answerLoad([], []);
    expect(page().querySelector('#add-title')?.textContent).toBe('Create Workout Entry');
    expect(await text()).toContain('Workout entry not found');
    expect(page().querySelector('table.entries')).toBeNull();
  });

  it('says so when the log cannot be loaded', async () => {
    answerMissingPlan();
    const bests = http.expectOne('/api/log/bests');
    http.expectOne('/api/log').error(new ProgressEvent('error'));
    expect(bests.cancelled).toBe(true);
    expect(await text()).toContain("Couldn't load your workout log.");
  });

  it('posts a new entry, then reloads the log and bests', async () => {
    await answerLoad([], []);
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const date = today(yesterday);
    type('date', date);
    type('exercise', 'Squat');
    type('sets', '3');
    type('reps', '5');
    type('weight_lb', '62.5');
    submit();

    const request = http.expectOne({ method: 'POST', url: '/api/log' });
    expect(request.request.body).toEqual({
      id: null,
      date,
      exercise: 'Squat',
      sets: 3,
      reps: 5,
      weight_kg: 28.349523125,
    } satisfies LogEntry);
    const saved = { ...(request.request.body as LogEntry), id: 3 };
    request.flush(saved);
    await answerLoad([saved], [{ exercise: 'Squat', best_weight_kg: 28.349523125, date }]);

    expect(await text()).toContain('Logged Squat.');
    expect(page().querySelector('table.bests')?.textContent).toContain('62.5');
    // Date and exercise stay for the next set; the numbers are cleared.
    expect(field('date').value).toBe(date);
    expect(exerciseField().value).toBe('Squat');
    expect(field('sets').value).toBe('');
  });

  it('sends a null weight when the weight is left empty', async () => {
    await answerLoad([], []);
    type('exercise', 'Push-up');
    type('sets', '3');
    type('reps', '15');
    submit();
    const request = http.expectOne({ method: 'POST', url: '/api/log' });
    expect((request.request.body as LogEntry).weight_kg).toBeNull();
  });

  it('blocks bad values and does not post', async () => {
    await answerLoad([], []);
    type('exercise', '');
    type('sets', '0');
    type('reps', '2.5');
    type('weight_lb', '-1');
    submit();
    http.expectNone({ method: 'POST', url: '/api/log' });
    const shown = await text();
    expect(shown).toContain('Please fix the highlighted fields first.');
    expect(shown).toContain('Choose an exercise from the list.');
    expect(shown).toContain('From 0 to 2,204.62 lb, or leave it empty.');
    expect(field('sets').getAttribute('aria-invalid')).toBe('true');
    expect(field('reps').getAttribute('aria-invalid')).toBe('true');
  });

  it('blocks numbers above the upper limits', async () => {
    await answerLoad([], []);
    type('exercise', 'Squat');
    type('sets', '1001');
    type('reps', '1e20');
    type('weight_lb', '2204.621');
    submit();
    http.expectNone({ method: 'POST', url: '/api/log' });
    const shown = await text();
    expect(shown).toContain('A whole number from 1 to 1000.');
    expect(shown).toContain('From 0 to 2,204.62 lb, or leave it empty.');
  });

  it('allows the upper limits themselves', async () => {
    await answerLoad([], []);
    type('exercise', 'Squat');
    type('sets', '1000');
    type('reps', '1000');
    type('weight_lb', '2204.62');
    submit();
    http.expectOne({ method: 'POST', url: '/api/log' });
  });

  it('links an error to its field only while the error is shown', async () => {
    await answerLoad([], []);
    expect(field('sets').getAttribute('aria-describedby')).toBeNull();
    type('sets', '0');
    submit();
    await fixture.whenStable();
    expect(field('sets').getAttribute('aria-describedby')).toBe('sets-error');
    expect(page().querySelector('#sets-error')).not.toBeNull();
    expect(field('date').getAttribute('aria-describedby')).toBeNull();
  });

  it('shows no empty-log messages while loading or after a load error', async () => {
    answerMissingPlan();
    await fixture.whenStable();
    let shown = page().textContent ?? '';
    expect(shown).toContain('Loading your log…');
    expect(shown).not.toContain('Nothing logged yet.');
    http.expectOne('/api/log/bests');
    http.expectOne('/api/log').error(new ProgressEvent('error'));
    shown = await text();
    expect(shown).not.toContain('Nothing logged yet.');
    expect(shown).not.toContain('No personal bests yet.');
  });

  it('lets the newest reload win when reloads overlap', async () => {
    // The first load is still pending when an entry is added.
    await fixture.whenStable();
    const oldEntries = http.expectOne({ method: 'GET', url: '/api/log' });
    const oldBests = http.expectOne('/api/log/bests');
    type('exercise', 'Squat');
    type('sets', '3');
    type('reps', '5');
    submit();
    http.expectOne({ method: 'POST', url: '/api/log' }).flush({ ...SQUAT, id: 7 });
    expect(oldEntries.cancelled).toBe(true);
    expect(oldBests.cancelled).toBe(true);
    await answerLoad([{ ...SQUAT, id: 7 }], [BEST]);
    expect(page().querySelector('table.entries')?.textContent).toContain('Squat');
  });

  it('offers exercises from the server allow-list', async () => {
    await answerLoad([], []);
    expect(Array.from(exerciseField().options).map((option) => option.textContent?.trim())).toEqual([
      'Choose an exercise', 'Squat', 'Push-up', 'Deadlift',
    ]);
    expect(exerciseField().querySelector('optgroup')?.label).toBe('Out of Plan');
  });

  it('shows the error the back end returns', async () => {
    await answerLoad([], []);
    type('exercise', 'Squat');
    type('sets', '3');
    type('reps', '5');
    submit();
    http
      .expectOne({ method: 'POST', url: '/api/log' })
      .flush(
        { error: 'Invalid request', detail: 'exercise: too long' },
        { status: 422, statusText: 'Unprocessable Entity' },
      );
    expect(await text()).toContain('Invalid request: exercise: too long');
  });
});
