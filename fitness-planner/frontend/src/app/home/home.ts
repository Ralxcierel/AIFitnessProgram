import { DatePipe, DecimalPipe, formatDate } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, ElementRef, computed, effect, inject, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import type ApexCharts from 'apexcharts/line';
import { ButtonDirective } from 'primeng/button';
import { Select } from 'primeng/select';
import { Tooltip } from 'primeng/tooltip';
import { Observable, catchError, forkJoin, of } from 'rxjs';
import { LogEntry, PersonalBest, UserProfile, WeeklyPlan } from '../core/api.types';
import { splitInches, toInches, toPounds } from '../core/imperial-units';
import { LogService } from '../log/log.service';
import { PlanService } from '../plan/plan.service';
import { ProfileService } from '../profile/profile.service';

function exerciseKey(name: string): string {
  return name.trim().replace(/\s+/g, ' ').toLowerCase();
}

const DAY_MS = 24 * 60 * 60 * 1000;

@Component({
  imports: [DatePipe, DecimalPipe, FormsModule, ButtonDirective, Select, Tooltip],
  selector: 'app-home',
  templateUrl: './home.html',
  styleUrl: './home.css',
})
export class Home {
  protected readonly loading = signal(true);
  protected readonly dataFailed = signal(false);
  protected readonly profile = signal<UserProfile | null>(null);
  protected readonly toPounds = toPounds;
  protected readonly height = computed(() => {
    const cm = this.profile()?.height_cm;
    return cm == null ? null : splitInches(Number(toInches(cm).toFixed(1)));
  });
  protected readonly bests = signal<PersonalBest[]>([]);
  private readonly entries = signal<LogEntry[]>([]);
  private readonly plan = signal<WeeklyPlan | null>(null);
  private readonly today = formatDate(new Date(), 'yyyy-MM-dd', 'en-US');
  private readonly plot = viewChild<ElementRef<HTMLDivElement>>('plot');
  protected readonly selected = signal<string | null>(null);
  private readonly displayed = signal<string | null>(null);
  protected readonly chartFailed = signal(false);

  protected readonly options = computed(() => {
    const cardio = new Set(
      this.plan()?.sessions.flatMap((session) =>
        session.exercises
          .filter((exercise) => exercise.activity_type === 'cardio')
          .map((exercise) => exerciseKey(exercise.name)),
      ),
    );
    const names = new Map<string, string>();
    for (const entry of this.entries()) {
      const key = exerciseKey(entry.exercise);
      if (entry.weight_kg !== null && entry.weight_kg > 0 && !cardio.has(key)) {
        names.set(key, entry.exercise);
      }
    }
    for (const best of this.bests()) {
      const key = exerciseKey(best.exercise);
      if (names.has(key)) names.set(key, best.exercise);
    }
    return Array.from(names, ([value, label]) => ({ value, label }))
      .sort((a, b) => a.label.localeCompare(b.label));
  });

  protected readonly shownExercise = computed(() =>
    this.options().find((option) => option.value === this.displayed())?.label,
  );

  protected readonly chartSeries = computed(() => {
    const byDate = new Map<string, number>();
    for (const entry of this.entries()) {
      if (!entry.weight_kg || exerciseKey(entry.exercise) !== this.displayed()) continue;
      // Epley estimate for multi-rep sets. A logged single already gives its weight.
      const estimatedMax = entry.reps === 1 ? entry.weight_kg : entry.weight_kg * (1 + entry.reps / 30);
      byDate.set(entry.date, Math.max(byDate.get(entry.date) ?? 0, estimatedMax));
    }
    const points = Array.from(byDate, ([date, weight]) => ({
      x: Date.parse(`${date}T00:00:00Z`),
      y: Number(toPounds(weight).toFixed(1)),
    })).sort((a, b) => a.x - b.x);

    const daily: { x: number; y: number | null }[] = [];
    const gaps: typeof daily = [];
    let lastGapEnd: number | undefined;
    for (const [index, point] of points.entries()) {
      const previous = points[index - 1];
      if (previous && point.x - previous.x > DAY_MS) {
        daily.push({ x: previous.x + DAY_MS, y: null });
        if (lastGapEnd !== previous.x) {
          if (lastGapEnd !== undefined) {
            gaps.push({ x: (lastGapEnd + previous.x) / 2, y: null });
          }
          gaps.push(previous);
        }
        gaps.push(point);
        lastGapEnd = point.x;
      }
      daily.push(point);
    }

    const series = [{ name: 'Estimated 1RM (lb)', data: daily }];
    if (gaps.length) series.push({ name: 'Gap in workout history', data: gaps });
    return series;
  });

  private readonly sessions = computed(() =>
    [...(this.plan()?.sessions ?? [])].sort((a, b) => a.start.localeCompare(b.start)),
  );

  private readonly todayIndex = computed(() =>
    this.sessions().findIndex((session) => session.start.slice(0, 10) === this.today),
  );

  protected readonly todaySession = computed(() => this.sessions()[this.todayIndex()]);

  protected readonly splitDay = computed(() => {
    const plan = this.plan();
    if (!plan) return 'No plan yet';
    const session = this.todaySession();
    if (session) return `Day ${this.todayIndex() + 1} · ${session.focus}`;
    const week = new Date(`${plan.week_of}T00:00:00Z`);
    week.setUTCDate(week.getUTCDate() + 7);
    return this.today >= plan.week_of && this.today < week.toISOString().slice(0, 10)
      ? 'Rest day'
      : 'No current plan';
  });

  constructor() {
    const log = inject(LogService);
    forkJoin({
      profile: this.load(inject(ProfileService).getProfile(), null),
      bests: this.load(log.getBests(), []),
      entries: this.load(log.getEntries(), []),
      plan: this.load(inject(PlanService).getCurrentPlan(), null, true),
    }).pipe(takeUntilDestroyed()).subscribe((dashboard) => {
      this.profile.set(dashboard.profile);
      this.bests.set(dashboard.bests);
      this.entries.set(dashboard.entries);
      this.plan.set(dashboard.plan);
      const first = this.options()[0]?.value ?? null;
      this.selected.set(first);
      this.displayed.set(first);
      this.loading.set(false);
    });

    effect((onCleanup) => {
      const plot = this.plot()?.nativeElement;
      const series = this.chartSeries();
      if (!plot || !series[0].data.length) return;
      let chart: ApexCharts | undefined;
      let cancelled = false;
      onCleanup(() => {
        cancelled = true;
        chart?.destroy();
      });
      void Promise.all([
        import('apexcharts/line'),
        import('apexcharts/features/keyboard'),
      ]).then(async ([{ default: Chart }]) => {
        if (cancelled) return;
        chart = new Chart(plot, {
          chart: {
            type: 'line', height: 260, foreColor: '#9aaabe',
            toolbar: { show: false }, animations: { enabled: false },
          },
          series,
          colors: ['#6fa9e8', '#6fa9e8'],
          grid: { borderColor: 'rgba(166, 190, 220, 0.14)' },
          legend: { show: false },
          stroke: { curve: 'straight', width: 3, lineCap: 'round', dashArray: [0, '0 7'] },
          markers: { size: [4, 0], hover: { sizeOffset: 0 } },
          xaxis: { type: 'datetime', labels: { datetimeUTC: true } },
          yaxis: { title: { text: 'Estimated 1RM (lb)' }, decimalsInFloat: 1 },
          tooltip: { theme: 'dark', shared: false, enabledOnSeries: [0], x: { format: 'MMM d, yyyy' } },
        });
        await chart.render();
      }).catch(() => {
        if (!cancelled) this.chartFailed.set(true);
      });
    });
  }

  protected showGraph(event: Event): void {
    event.preventDefault();
    if (this.displayed() === this.selected()) return;
    this.chartFailed.set(false);
    this.displayed.set(this.selected());
  }

  private load<T>(request: Observable<T>, fallback: T, allowMissing = false): Observable<T> {
    return request.pipe(catchError((error: unknown) => {
      if (!(allowMissing && error instanceof HttpErrorResponse && error.status === 404)) {
        this.dataFailed.set(true);
      }
      return of(fallback);
    }));
  }
}
