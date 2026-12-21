import { Component, inject } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { TroopService } from '../../core/services/troop.service';

@Component({
  selector: 'app-dashboard',
  imports: [RouterLink, DatePipe],
  templateUrl: './dashboard.html',
  styleUrls: ['./dashboard.css', '../admin/admin-shared.css'],
})
export class Dashboard {
  protected readonly auth = inject(AuthService);
  protected readonly troops = inject(TroopService);
  protected readonly today = new Date();
}
