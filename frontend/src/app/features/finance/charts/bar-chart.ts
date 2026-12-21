import { Component, computed, input } from '@angular/core';
import { formatAmount } from '../../../models/finance.model';

export interface BarDatum {
  label: string;
  income: number;
  expenses: number;
}

const niceMax = (raw: number): number => {
  if (raw <= 0) return 1;
  const exponent = Math.floor(Math.log10(raw));
  const base = Math.pow(10, exponent);
  const n = raw / base;
  const step = n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10;
  return step * base;
};

const fmtTick = (value: number): string => {
  if (value === 0) return '0';
  if (value >= 1000) {
    const k = value / 1000;
    return `${Number.isInteger(k) ? k : Number(k.toFixed(1))}k`;
  }
  return String(Number(value.toFixed(2)));
};

@Component({
  selector: 'app-fin-bar-chart',
  template: `
    <div class="fin-chart">
      <div class="fin-chart-legend">
        <span><i class="swatch income"></i> Income</span>
        <span><i class="swatch expense"></i> Expenses</span>
      </div>
      <svg
        class="fin-chart-svg"
        [attr.viewBox]="'0 0 ' + W + ' ' + H"
        role="img"
        aria-label="Cash flow bar chart"
      >
        @for (tick of ticks(); track tick.label) {
          <line [attr.x1]="PAD_L" [attr.x2]="W - PAD_R" [attr.y1]="tick.y" [attr.y2]="tick.y" class="grid-line" />
          <text [attr.x]="PAD_L - 8" [attr.y]="tick.y + 3.5" text-anchor="end" class="axis-text">
            {{ tick.label }}
          </text>
        }
        <line
          [attr.x1]="PAD_L"
          [attr.x2]="W - PAD_R"
          [attr.y1]="PAD_T + PLOT_H"
          [attr.y2]="PAD_T + PLOT_H"
          class="axis-line"
        />
        @for (group of groups(); track group.label) {
          @if (group.incomeH > 0) {
            <rect
              [attr.x]="group.incomeX"
              [attr.y]="group.incomeY"
              [attr.width]="group.barW"
              [attr.height]="group.incomeH"
              rx="3"
              class="bar-income"
            >
              <title>{{ group.label }} income: {{ group.incomeText }} TND</title>
            </rect>
          }
          @if (group.expensesH > 0) {
            <rect
              [attr.x]="group.expensesX"
              [attr.y]="group.expensesY"
              [attr.width]="group.barW"
              [attr.height]="group.expensesH"
              rx="3"
              class="bar-expense"
            >
              <title>{{ group.label }} expenses: {{ group.expensesText }} TND</title>
            </rect>
          }
          <text [attr.x]="group.cx" [attr.y]="PAD_T + PLOT_H + 18" text-anchor="middle" class="axis-text">
            {{ group.label }}
          </text>
        }
      </svg>
    </div>
  `,
  styles: [
    `
      .fin-chart {
        width: 100%;
      }
      .fin-chart-legend {
        display: flex;
        gap: 1rem;
        font-size: 0.78rem;
        color: #6c7261;
        margin-bottom: 0.35rem;
        font-weight: 500;
      }
      .fin-chart-legend .swatch {
        display: inline-block;
        width: 10px;
        height: 10px;
        border-radius: 3px;
        margin-right: 0.35rem;
      }
      .swatch.income {
        background: #4d5d1d;
      }
      .swatch.expense {
        background: #f26a21;
      }
      .fin-chart-svg {
        width: 100%;
        height: auto;
        display: block;
        overflow: visible;
      }
      .grid-line {
        stroke: #e9e4d6;
        stroke-width: 1;
        stroke-dasharray: 3 4;
      }
      .axis-line {
        stroke: #d8d2c0;
        stroke-width: 1;
      }
      .axis-text {
        font-family: inherit;
        font-size: 11px;
        fill: #6c7261;
      }
      .bar-income {
        fill: #4d5d1d;
      }
      .bar-expense {
        fill: #f26a21;
      }
    `,
  ],
})
export class FinanceBarChart {
  readonly data = input<BarDatum[]>([]);

  protected readonly W = 620;
  protected readonly H = 250;
  protected readonly PAD_L = 54;
  protected readonly PAD_R = 10;
  protected readonly PAD_T = 16;
  protected readonly PLOT_W = this.W - this.PAD_L - this.PAD_R;
  protected readonly PLOT_H = this.H - this.PAD_T - 32;

  protected readonly maxValue = computed(() => {
    const max = this.data().reduce((acc, d) => Math.max(acc, d.income, d.expenses), 0);
    return niceMax(max);
  });

  protected readonly ticks = computed(() => {
    const max = this.maxValue();
    const ticks: { y: number; label: string }[] = [];
    for (let i = 4; i >= 0; i--) {
      const value = (max * i) / 4;
      ticks.push({ y: this.PAD_T + this.PLOT_H - (value / max) * this.PLOT_H, label: fmtTick(value) });
    }
    return ticks;
  });

  protected readonly groups = computed(() => {
    const data = this.data();
    const n = data.length || 1;
    const max = this.maxValue();
    const groupW = this.PLOT_W / n;
    const barW = Math.min(24, Math.max(8, groupW * 0.26));
    const gap = 3;
    const baseY = this.PAD_T + this.PLOT_H;

    return data.map((d, index) => {
      const cx = this.PAD_L + groupW * (index + 0.5);
      const incomeH = Math.round(((d.income / max) * this.PLOT_H) * 100) / 100;
      const expensesH = Math.round(((d.expenses / max) * this.PLOT_H) * 100) / 100;
      return {
        label: d.label,
        cx,
        barW,
        incomeX: cx - barW - gap / 2,
        incomeY: baseY - incomeH,
        incomeH: d.income > 0 ? Math.max(incomeH, 2) : 0,
        incomeText: formatAmount(d.income),
        expensesX: cx + gap / 2,
        expensesY: baseY - expensesH,
        expensesH: d.expenses > 0 ? Math.max(expensesH, 2) : 0,
        expensesText: formatAmount(d.expenses),
      };
    });
  });
}
