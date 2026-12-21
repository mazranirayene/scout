import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TroopNavSection } from '../../../models/troop.model';

@Component({
  selector: 'app-troop-nav',
  imports: [RouterLink],
  templateUrl: './troop-nav.html',
  styleUrls: ['./troop-nav.css'],
})
export class TroopNav {
  readonly troopId = input.required<string>();
  readonly active = input<TroopNavSection>('overview');
  readonly showOverview = input(true);
}
