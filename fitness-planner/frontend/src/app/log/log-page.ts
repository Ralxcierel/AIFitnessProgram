import { DatePipe, DecimalPipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  AbstractControl,
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  ValidationErrors,
  ValidatorFn,
  Validators,
} from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ButtonDirective } from 'primeng/button';
import { InputText } from 'primeng/inputtext';
import { Tooltip } from 'primeng/tooltip';
import { Subject, catchError, forkJoin, map, of, startWith, switchMap } from 'rxjs';
import { LogEntry, PersonalBest, WeeklyPlan } from '../core/api.types';
import { errorText } from '../core/error-text';
import { toKilograms, toPounds } from '../core/imperial-units';
import { NumericEntry } from '../core/numeric-entry';
import { PlanService } from '../plan/plan.service';
import { LogService } from './log.service';

/** Same limits as in backend/app/workout_log.py. */
export const MAX_SETS_OR_REPS = 1000;
const MAX_WEIGHT_KG = 1000;
const MAX_WEIGHT_LB = Math.floor(toPounds(MAX_WEIGHT_KG) * 100) / 100;

/** Today's date in the user's time zone, as YYYY-MM-DD. */
export function today(now: Date = new Date()): string {
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${month}-${day}`;
}

/** The last five calendar years, including both endpoints. */
export function workoutDateRange(now: Date = new Date()): { min: string; max: string } {
  const startYear = now.getFullYear() - 5;
  const month = now.getMonth();
  const lastDay = new Date(startYear, month + 1, 0).getDate();
  const start = new Date(startYear, month, Math.min(now.getDate(), lastDay));
  return { min: today(start), max: today(now) };
}

function workoutDate(control: AbstractControl): ValidationErrors | null {
  const value = control.value as string;
  if (!value) return null;  // handled by required
  const { min, max } = workoutDateRange();
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && value >= min && value <= max
    ? null
    : { dateRange: true };
}

/** A whole number from min to max (empty is handled by `required`). */
function wholeFrom(min: number, max: number): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    const value = control.value as number | null;
    if (value === null) return null;
    return Number.isInteger(value) && value >= min && value <= max ? null : { range: true };
  };
}

/** Empty, or a weight within the back end's allowed range. */
function optionalWeight(control: AbstractControl): ValidationErrors | null {
  const value = control.value as number | null;
  return value === null || (value >= 0 && value <= MAX_WEIGHT_LB) ? null : { range: true };
}

function displayWeight(kg: number): number {
  return Number(toPounds(kg).toFixed(2));
}

function exerciseKey(name: string): string {
  return name.trim().replace(/\s+/g, ' ').toLowerCase();
}

/** Workout log page: add entries, see them, and see personal bests (Step A4). */
@Component({
  selector: 'app-log-page',
  imports: [DatePipe, DecimalPipe, ReactiveFormsModule, RouterLink, ButtonDirective, InputText, NumericEntry, Tooltip],
  templateUrl: './log-page.html',
  styleUrl: './log-page.css',
})
export class LogPage {
  private readonly log = inject(LogService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly workoutDateRange = workoutDateRange;
  protected readonly maxWeightLb = MAX_WEIGHT_LB;
  protected readonly toPounds = toPounds;
  protected readonly editingEntry = signal<LogEntry | null>(null);

  protected readonly form = new FormGroup({
    date: new FormControl(today(), {
      nonNullable: true,
      validators: [
        Validators.required,
        (control) => control.value === this.editingEntry()?.date ? null : workoutDate(control),
      ],
    }),
    exercise: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    sets: new FormControl<number | null>(null, [
      Validators.required,
      wholeFrom(1, MAX_SETS_OR_REPS),
    ]),
    reps: new FormControl<number | null>(null, [
      Validators.required,
      wholeFrom(1, MAX_SETS_OR_REPS),
    ]),
    weight_lb: new FormControl<number | null>(null, optionalWeight),
  });

  /** Each push reloads the log; a newer reload cancels an older one. */
  private readonly reload = new Subject<void>();

  protected readonly exercises = signal<string[]>([]);
  protected readonly exerciseLoading = signal(true);
  protected readonly exerciseLoadError = signal('');
  protected readonly entries = signal<LogEntry[]>([]);
  protected readonly bests = signal<PersonalBest[]>([]);
  protected readonly loading = signal(true);
  protected readonly loadError = signal('');
  protected readonly saving = signal(false);
  protected readonly saveMessage = signal('');
  protected readonly saveError = signal('');
  protected readonly deletingId = signal<number | null>(null);
  protected readonly deleteMessage = signal('');
  protected readonly deleteError = signal('');
  protected readonly currentPlan = signal<WeeklyPlan | null>(null);
  protected readonly planLoading = signal(true);
  protected readonly planError = signal('');
  protected readonly exerciseGroups = computed(() => {
    const catalog = new Map(this.exercises().map((name) => [exerciseKey(name), name]));
    const planned = new Set<string>();
    for (const session of this.currentPlan()?.sessions ?? []) {
      for (const { name } of session.exercises) {
        const key = exerciseKey(name);
        planned.add(key);
        if (!catalog.has(key)) catalog.set(key, name);
      }
    }
    const editing = this.editingEntry();
    if (editing) catalog.set(exerciseKey(editing.exercise), editing.exercise);

    const inPlan: string[] = [];
    const outOfPlan: string[] = [];
    for (const [key, name] of catalog) {
      (planned.has(key) ? inPlan : outOfPlan).push(name);
    }
    return [
      { label: 'In Plan', names: inPlan },
      { label: this.planLoading() || this.planError() ? 'Exercises' : 'Out of Plan', names: outOfPlan },
    ].filter((group) => group.names.length);
  });

  constructor() {
    inject(PlanService).getCurrentPlan().pipe(takeUntilDestroyed()).subscribe({
      next: (plan) => {
        this.currentPlan.set(plan);
        this.planLoading.set(false);
      },
      error: (error: unknown) => {
        if (!(error instanceof HttpErrorResponse && error.status === 404)) {
          this.planError.set(`Couldn't load your current plan. ${errorText(error)}`);
        }
        this.planLoading.set(false);
      },
    });

    this.log.getExercises().pipe(takeUntilDestroyed()).subscribe({
      next: (names) => {
        this.exercises.set(names);
        this.exerciseLoading.set(false);
      },
      error: (error: unknown) => {
        this.exerciseLoadError.set(`Couldn't load the exercise list. ${errorText(error)}`);
        this.exerciseLoading.set(false);
      },
    });

    // Old results no longer apply once the form changes.
    this.form.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => {
      this.saveMessage.set('');
      this.saveError.set('');
    });
    this.reload
      .pipe(
        startWith(undefined),
        switchMap(() =>
          forkJoin({ entries: this.log.getEntries(), bests: this.log.getBests() }).pipe(
            map((loaded) => ({ ...loaded, error: null as unknown })),
            catchError((error: unknown) => of({ entries: null, bests: null, error })),
          ),
        ),
        takeUntilDestroyed(),
      )
      .subscribe(({ entries, bests, error }) => {
        if (entries && bests) {
          this.entries.set(entries);
          this.bests.set(bests);
          this.loadError.set('');
        } else {
          this.loadError.set(`Couldn't load your workout log. ${errorText(error)}`);
        }
        this.loading.set(false);
      });
  }

  protected edit(entry: LogEntry, dateInput: HTMLInputElement): void {
    if (entry.id === null || this.saving() || this.deletingId() !== null) return;
    this.editingEntry.set(entry);
    this.form.reset({
      date: entry.date,
      exercise: entry.exercise,
      sets: entry.sets,
      reps: entry.reps,
      weight_lb: entry.weight_kg === null ? null : displayWeight(entry.weight_kg),
    });
    dateInput.focus();
  }

  protected cancelEdit(): void {
    this.editingEntry.set(null);
    this.form.reset({ date: today() });
  }

  protected save(): void {
    if (this.saving() || this.deletingId() !== null) return;
    this.saveMessage.set('');
    this.saveError.set('');
    this.form.controls.date.updateValueAndValidity({ emitEvent: false });
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.saveError.set('Please fix the highlighted fields first.');
      return;
    }
    const value = this.form.getRawValue();
    const originalWeight = this.editingEntry()?.weight_kg ?? null;
    const weight = value.weight_lb === null
      ? null
      : originalWeight !== null && value.weight_lb === displayWeight(originalWeight)
        ? originalWeight
        : toKilograms(value.weight_lb);
    const entry: LogEntry = {
      id: null,
      date: value.date,
      exercise: value.exercise.trim(),
      sets: value.sets as number,
      reps: value.reps as number,
      weight_kg: weight,
    };
    this.saving.set(true);
    const id = this.editingEntry()?.id ?? null;
    const request = id === null ? this.log.addEntry(entry) : this.log.updateEntry(id, entry);
    request
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (saved) => {
          if (id === null) {
            // Keep the date and exercise for the next set; clear the numbers.
            this.form.reset({ date: value.date, exercise: saved.exercise });
          } else {
            this.cancelEdit();
          }
          this.saveMessage.set(id === null ? `Logged ${saved.exercise}.` : `Updated ${saved.exercise}.`);
          this.saving.set(false);
          this.reload.next();
        },
        error: (err: unknown) => {
          if (id !== null && err instanceof HttpErrorResponse && err.status === 404) {
            this.cancelEdit();
            this.reload.next();
          }
          this.saveError.set(errorText(err));
          this.saving.set(false);
        },
      });
  }

  protected deleteEntry(entry: LogEntry): void {
    const id = entry.id;
    if (id === null || this.saving() || this.deletingId() !== null) return;
    const weight = entry.weight_kg === null ? '' : ` at ${displayWeight(entry.weight_kg)} lb`;
    const setsAndReps = `${entry.sets} sets × ${entry.reps} reps${weight}`;
    if (!window.confirm(`Delete ${entry.exercise} from ${entry.date} (${setsAndReps})?`)) return;
    this.deleteMessage.set('');
    this.deleteError.set('');
    this.deletingId.set(id);

    this.log.deleteEntry(id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        if (this.editingEntry()?.id === id) this.cancelEdit();
        this.deleteMessage.set(`Deleted ${entry.exercise}.`);
        this.deletingId.set(null);
        this.reload.next();
      },
      error: (err: unknown) => {
        this.deleteError.set(`Couldn't delete the entry. ${errorText(err)}`);
        this.deletingId.set(null);
        if (err instanceof HttpErrorResponse && err.status === 404) {
          if (this.editingEntry()?.id === id) this.cancelEdit();
          this.reload.next();
        }
      },
    });
  }

  /** True when a field is invalid and the user has touched it. */
  protected showError(field: keyof typeof this.form.controls): boolean {
    const control = this.form.controls[field];
    return control.invalid && control.touched;
  }

  /** The id of a field's error message while it is shown, for screen readers. */
  protected errorId(field: keyof typeof this.form.controls): string | null {
    return this.showError(field) ? `${field}-error` : null;
  }
}
