import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { Observable, finalize, shareReplay, tap } from 'rxjs';
import {
  ChatMessage,
  ProfileChatRequest,
  ProfileChatResponse,
  UserProfile,
} from '../core/api.types';

/** Calls the profile endpoints (Steps A1 and A2). */
@Injectable({ providedIn: 'root' })
export class ProfileService {
  private readonly http = inject(HttpClient);
  private readonly name = signal<string | null>(null);
  private pendingProfile?: Observable<UserProfile>;
  readonly savedName = this.name.asReadonly();

  /** Sends the whole chat so far; the last message must be from the user. */
  chat(messages: ChatMessage[]): Observable<ProfileChatResponse> {
    const body: ProfileChatRequest = { messages };
    return this.http.post<ProfileChatResponse>('/api/profile/chat', body).pipe(
      tap(({ profile }) => this.name.set(profile.name)),
    );
  }

  /** The saved profile, or an empty one if nothing is saved yet. */
  getProfile(): Observable<UserProfile> {
    return (this.pendingProfile ??= this.http.get<UserProfile>('/api/profile').pipe(
      tap((profile) => this.name.set(profile.name)),
      finalize(() => { this.pendingProfile = undefined; }),
      shareReplay({ bufferSize: 1, refCount: true }),
    ));
  }

  /** Replaces the saved profile and returns what was saved. */
  saveProfile(profile: UserProfile): Observable<UserProfile> {
    return this.http.put<UserProfile>('/api/profile', profile).pipe(
      tap((saved) => this.name.set(saved.name)),
    );
  }
}
