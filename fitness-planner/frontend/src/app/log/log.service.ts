import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { LogEntry, PersonalBest } from '../core/api.types';

/** Calls the workout log endpoints (Step A4). */
@Injectable({ providedIn: 'root' })
export class LogService {
  private readonly http = inject(HttpClient);

  /** Saves one entry; the server assigns its id. */
  addEntry(entry: LogEntry): Observable<LogEntry> {
    return this.http.post<LogEntry>('/api/log', entry);
  }

  updateEntry(id: number, entry: LogEntry): Observable<LogEntry> {
    return this.http.put<LogEntry>(`/api/log/${id}`, entry);
  }

  deleteEntry(id: number): Observable<void> {
    return this.http.delete<void>(`/api/log/${id}`);
  }

  /** Names from the exercise catalog. */
  getExercises(): Observable<string[]> {
    return this.http.get<string[]>('/api/exercises');
  }

  /** All entries, newest first. */
  getEntries(): Observable<LogEntry[]> {
    return this.http.get<LogEntry[]>('/api/log');
  }

  /** Heaviest weight per exercise, sorted by exercise name. */
  getBests(): Observable<PersonalBest[]> {
    return this.http.get<PersonalBest[]>('/api/log/bests');
  }
}
