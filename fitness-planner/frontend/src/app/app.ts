import { Component } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import type { MenuItem } from 'primeng/api';
import { MenubarModule } from 'primeng/menubar';

@Component({
  imports: [MenubarModule, RouterLink, RouterLinkActive, RouterOutlet],
  selector: 'app-root',
  styleUrl: './app.css',
  templateUrl: './app.html',
})
export class App {
  protected readonly items: MenuItem[] = [
    { label: 'Home', icon: 'pi pi-home', routerLink: '/', routerLinkActiveOptions: { exact: true } },
    { label: 'Profile', icon: 'pi pi-user', routerLink: '/profile' },
    { label: 'Plan', icon: 'pi pi-pencil', routerLink: '/plan' },
    { label: 'Log', icon: 'pi pi-stopwatch', routerLink: '/log' },
  ];
}
