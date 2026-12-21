import { Component, computed, input } from '@angular/core';
import { formatAmount } from '../../../models/finance.model';

export interface DonutDatum {
  label: string;
  value: number;
  color?: string;
}

const PALETTE = ['#4d5d1d', '#f26a21', '#6f8429', '#e0a100', '#2f5d9a', '#b0453a', '#8a6fb0'];

@Component({
  selector: 'app-fin-donut-chart',
  template: `
    <div class="donut-wrap">
      <div class="donut-figure">
        <svg
          [attr.viewBox]="'0 0 ' + size() + ' ' + size()"
          role="img"
          aria-label="Distribution donut chart"
          class="donut-svg"
        >
          <circle
            [attr.cx]="center()"
            [attr.cy]="center()"
            [attr.r]="radius()"
            fill="none"
            stroke="#ece7da"
            [attr.stroke-width]="thickness()"
          />
          @for (s of slices(); track s.label) {
            <circle
              [attr.cx]="center()"
              [attr.cy]="center()"
              [attr.r]="radius()"
              fill="none"
              [attr.stroke]="s.color"
              [attr.stroke-width]="thickness()"
              [attr.stroke-dasharray]="s.dash"
              [attr.stroke-dashoffset]="s.offset"
              [attr.transform]="'rotate(-90 ' + center() + ' ' + center() + ')'"
            >
              <title>{{ s.label }}: {{ s.valueText }} TND ({{ s.percent }}%)</title>
            </circle>
          }
          <text [attr.x]="center()" [attr.y]="center() + 1" text-anchor="middle" class="donut-value">
            {{ displayValue() }}
          </text>
          <text [attr.x]="center()" [attr.y]="center() + 16" text-anchor="middle" class="donut-label">
            {{ centerLabel() }}
          </text>
        </svg>
      </div>
      <ul class="donut-legend">
        @for (s of slices(); track s.label) {
          <li>
            <span class="lg-dot" [style.background]="s.color"></span>
            <span class="lg-label" [title]="s.label">{{ s.label }}</span>
            <span class="lg-val">{{ s.valueText }} <small>TND · {{ s.percent }}%</small></span>
          </li>
        }
      </ul>
    </div>
  `,
  styles: [
    `
      .donut-wrap {
        display: flex;
        align-items: center;
        gap: 1.1rem;
        flex-wrap: wrap;
      }
      .donut-figure {
        flex: 0 0 172px;
        width: 172px;
        max-width: 100%;
        margin-inline: auto;
      }
      .donut-svg {
        width: 100%;
        height: auto;
        display: block;
      }
      .donut-value {
        font-family: inherit;
        font-size: 20px;
        font-weight: 700;
        fill: #222812;
      }
      .donut-label {
        font-family: inherit;
        font-size: 9.5px;
        font-weight: 600;
        letter-spacing: 0.06em;
        text-transform: uppercase;
        fill: #6c7261;
      }
      .donut-legend {
        list-style: none;
        margin: 0;
        padding: 0;
        flex: 1 1 190px;
        min-width: 0;
        display: flex;
        flex-direction: column;
        gap: 0.5rem;
        font-size: 0.82rem;
      }
      .donut-legend li {
        display: flex;
        align-items: center;
        gap: 0.5rem;
      }
      .lg-dot {
        flex: 0 0 10px;
        width: 10px;
        height: 10px;
        border-radius: 3px;
      }
      .lg-label {
        flex: 1 1 auto;
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        font-weight: 600;
        color: #222812;
      }
      .lg-val {
        flex: 0 0 auto;
        font-weight: 600;
        color: #4d5d1d;
        white-space: nowrap;
      }
      .lg-val small {
        color: #6c7261;
        font-weight: 500;
      }
    `,
  ],
})
export class FinanceDonutChart {
  readonly data = input<DonutDatum[]>([]);
  readonly centerValue = input('');
  readonly centerLabel = input('Total');
  readonly size = input(180);
  readonly thickness = input(24);

  protected readonly center = computed(() => this.size() / 2);
  protected readonly radius = computed(() => (this.size() - this.thickness()) / 2);

  protected readonly total = computed(() => this.data().reduce((sum, d) => sum + d.value, 0));

  protected readonly displayValue = computed(() => this.centerValue() || formatAmount(this.total()));

  protected readonly slices = computed(() => {
    const total = this.total();
    const circumference = 2 * Math.PI * this.radius();
    let offset = 0;
    return this.data()
      .filter((d) => d.value > 0)
      .map((d, index) => {
        const fraction = total > 0 ? d.value / total : 0;
        const length = fraction * circumference;
        const slice = {
          label: d.label,
          value: d.value,
          valueText: formatAmount(d.value),
          percent: Math.round(fraction * 1000) / 10,
          color: d.color ?? PALETTE[index % PALETTE.length],
          dash: `${length} ${circumference - length}`,
          offset: -offset,
        };
        offset += length;
        return slice;
      });
  });
}
