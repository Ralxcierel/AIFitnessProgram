import { Component, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import type { MenuItem } from 'primeng/api';
import { MenubarModule } from 'primeng/menubar';
import { ProfileService } from './profile/profile.service';

@Component({
  imports: [MenubarModule, RouterLink, RouterLinkActive, RouterOutlet],
  selector: 'app-root',
  styleUrl: './app.css',
  templateUrl: './app.html',
})
export class App {
  private readonly profile = inject(ProfileService);
  protected readonly profileName = this.profile.savedName;
  protected readonly items: MenuItem[] = [
    { label: 'Home', icon: 'pi pi-home', routerLink: '/', routerLinkActiveOptions: { exact: true } },
    { label: 'Profile', icon: 'pi pi-user', routerLink: '/profile' },
    { label: 'Plan', icon: 'pi pi-pencil', routerLink: '/plan' },
    { label: 'Log', icon: 'pi pi-stopwatch', routerLink: '/log' },
  ];

  constructor() {
    this.profile.getProfile().pipe(takeUntilDestroyed()).subscribe({ error: () => {} });
  }
}
