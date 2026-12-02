import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { catchError, of } from 'rxjs';
import { ApiService } from '../core/api.service';
import { LogEntry, PersonalBest, Session, WeeklyPlan } from '../core/api.types';
import { LogService } from '../log/log.service';
import { PlanService } from '../plan/plan.service';

interface ProgressPoint {
  date: string;
  label: string;
  value: number;
  heightPercent: number;
}

/** Dashboard: backend status, today's plan, exercise progress, and personal records. */
@Component({
  selector: 'app-home',
  templateUrl: './home.html',
  styleUrl: './home.css',
})
export class Home {
  protected readonly status = signal('checking…');
  protected readonly failed = signal(false);
  protected readonly entries = signal<LogEntry[]>([]);
  protected readonly bests = signal<PersonalBest[]>([]);
  protected readonly exercises = signal<string[]>([]);
  protected readonly selectedExercise = signal('');
  protected readonly logFailed = signal(false);
  protected readonly exerciseFailed = signal(false);
  protected readonly plan = signal<WeeklyPlan | null>(null);
  protected readonly planFailed = signal(false);
  protected readonly today = localDateString(new Date());

  protected readonly progress = computed<ProgressPoint[]>(() => {
    const selected = this.selectedExercise();
    const matching = this.entries().filter((entry) => entry.exercise.toLocaleLowerCase() === selected.toLocaleLowerCase());
    if (!selected || !matching.length) return [];
    const weighted = matching.some((entry) => entry.weight_kg !== null);
    const byDate = new Map<string, number>();
    for (const entry of matching) {
      if (weighted) {
        if (entry.weight_kg === null) continue;
        byDate.set(entry.date, Math.max(byDate.get(entry.date) ?? 0, entry.weight_kg));
      } else {
        byDate.set(entry.date, (byDate.get(entry.date) ?? 0) + entry.sets * entry.reps);
      }
    }
    const values = [...byDate.entries()].sort(([a], [b]) => a.localeCompare(b));
    const max = Math.max(...values.map(([, value]) => value), 0);
    return values.map(([date, value]) => ({
      date,
      label: date.slice(5),
      value,
      heightPercent: max > 0 ? Math.max(5, (value / max) * 100) : 5,
    }));
  });

  protected readonly progressMetric = computed(() => {
    const selected = this.selectedExercise().toLocaleLowerCase();
    const matching = this.entries().filter((entry) => entry.exercise.toLocaleLowerCase() === selected);
    return matching.some((entry) => entry.weight_kg !== null) ? 'Top weight (kg)' : 'Total reps';
  });

  protected readonly todaySession = computed<Session | null>(() => {
    const plan = this.plan();
    if (!plan || this.today < plan.week_of || this.today > addDays(plan.week_of, 6)) return null;
    return plan.sessions.find((session) => session.start.slice(0, 10) === this.today) ?? null;
  });

  protected readonly planCoversToday = computed(() => {
    const plan = this.plan();
    return !!plan && this.today >= plan.week_of && this.today <= addDays(plan.week_of, 6);
  });

  constructor() {
    inject(ApiService).getHealth().pipe(takeUntilDestroyed()).subscribe({
      next: (health) => this.status.set(health.status),
      error: () => this.failed.set(true),
    });

    const log = inject(LogService);
    log.getEntries().pipe(catchError(() => { this.logFailed.set(true); return of([]); }), takeUntilDestroyed())
      .subscribe((entries) => {
        this.entries.set(entries);
        this.chooseDefaultExercise();
      });
    log.getBests().pipe(catchError(() => of([])), takeUntilDestroyed())
      .subscribe((bests) => this.bests.set(bests));
    log.getExercises().pipe(catchError(() => { this.exerciseFailed.set(true); return of([]); }), takeUntilDestroyed())
      .subscribe((exercises) => {
        this.exercises.set(exercises);
        this.chooseDefaultExercise();
      });
    inject(PlanService).getCurrentPlan().pipe(
      catchError((error: { status?: number }) => {
        if (error.status !== 404) this.planFailed.set(true);
        return of(null);
      }),
      takeUntilDestroyed(),
    ).subscribe((plan) => this.plan.set(plan));
  }

  protected selectExercise(value: string): void {
    this.selectedExercise.set(value);
  }

  protected formatTime(value: string): string {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? '' : date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  }

  protected displayValue(value: number): string {
    return Number.isInteger(value) ? String(value) : value.toFixed(1);
  }

  private chooseDefaultExercise(): void {
    if (this.selectedExercise() || !this.exercises().length) return;
    const logged = this.entries().find((entry) => this.exercises().some((name) => name.toLocaleLowerCase() === entry.exercise.toLocaleLowerCase()));
    this.selectedExercise.set(logged?.exercise ?? this.exercises()[0]);
  }
}

function localDateString(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function addDays(isoDate: string, count: number): string {
  const [year, month, day] = isoDate.split('-').map(Number);
  const date = new Date(year, month - 1, day + count, 12);
  return localDateString(date);
}
