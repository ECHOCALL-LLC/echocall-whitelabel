import { Component, computed, DestroyRef, inject, type OnInit, signal } from '@angular/core';
import { FormBuilder, FormControl, type FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSelectModule } from '@angular/material/select';
import { RouterLink } from '@angular/router';
import { provideTranslocoScope, TranslocoDirective } from '@jsverse/transloco';
import { firstValueFrom } from 'rxjs';
import { readApiError } from '../../../core/errors/api-error';
import type { Agent, CallState, PhoneNumber, PlacedCall } from '../../../core/hub/hub.models';
import { HubService } from '../../../core/hub/hub.service';
import { NotifyService } from '../../../core/notify/notify.service';
import { FieldErrorPipe } from '../../../shared/forms/field-error.pipe';
import { callableNumberValidator, compactNumber } from '../../../shared/forms/validators';

export interface AgentPhoneCallDialogData {
  /** The public agent id, `agent_<number>`. */
  agentId: string;
  agentName: string;
}

/** Where the dialog is: filling in the call, the call running, the call over. */
type Stage = 'form' | 'calling' | 'ended';

/** How often the dialog asks where the call stands. */
const POLL_MS = 4000;
/** Failed status reads in a row after which the dialog stops asking and points to the conversations. */
const POLL_FAILURES = 3;
/** The service names placeholders like this and takes at most 30 of them per call. */
const PLACEHOLDER = /\{\{\s*([A-Za-z_][A-Za-z0-9_]{0,63})\s*\}\}/g;
const MAX_VARIABLES = 30;
/** The states of a call that is not over yet. */
const RUNNING: string[] = ['initiated', 'in_progress'];

/**
 * The `{{placeholders}}` of an agent's prompt and first message, in the order
 * they first appear. Names starting with `system__` are filled by the service
 * itself on every call and are left out.
 */
export function promptPlaceholders(...texts: (string | null | undefined)[]): string[] {
  const names: string[] = [];
  for (const text of texts) {
    for (const match of (text ?? '').matchAll(PLACEHOLDER)) {
      const name = match[1];
      if (/^system__/i.test(name) || names.includes(name)) continue;
      names.push(name);
    }
  }
  return names.slice(0, MAX_VARIABLES);
}

/** A number this account owns that may place a call right now. */
function canCall(number: PhoneNumber): boolean {
  return (
    number.status === 'active' &&
    number.supportsOutbound !== false &&
    number.kycStatus !== 'pending' &&
    number.kycStatus !== 'rejected'
  );
}

/** Seconds as m:ss, the way a phone shows a running call. */
export function clock(seconds: number): string {
  const whole = Math.max(0, Math.floor(seconds));
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
}

/** What the service answers when it refuses to place the call, as a text of this dialog. */
const REFUSALS: Record<string, string> = {
  call_limit_reached: 'user.agents.phoneCall.errors.limit',
  number_not_usable: 'user.agents.phoneCall.errors.notUsable',
  number_not_verified: 'user.agents.phoneCall.errors.notVerified',
  phone_number_required: 'user.agents.phoneCall.errors.noLine',
  call_failed: 'user.agents.phoneCall.errors.notPlaced',
};

/**
 * Lets one of the customer's voice agents call one number now, for real, and
 * follows the call until it is over. Unlike the test call in the browser, this
 * dials a telephone: the minutes are billed like any other call, and the person
 * called first hears the agent's greeting. The fields for the call come from the
 * agent itself: one per placeholder in its prompt, so the customer hands the
 * agent its task for exactly this call.
 */
@Component({
  selector: 'app-agent-phone-call-dialog',
  imports: [
    ReactiveFormsModule,
    MatDialogModule,
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatProgressBarModule,
    MatSelectModule,
    RouterLink,
    TranslocoDirective,
    FieldErrorPipe,
  ],
  providers: [provideTranslocoScope('user')],
  template: `
    <ng-container *transloco="let t">
      <h2 mat-dialog-title>{{ t('user.agents.phoneCall.title', { name: data.agentName }) }}</h2>
      @if (stage() === 'form') {
        <form [formGroup]="form" (ngSubmit)="start()" novalidate>
          <mat-dialog-content class="fields">
            @if (loading()) {
              <mat-progress-bar mode="indeterminate" />
            }
            <p class="hint">{{ t('user.agents.phoneCall.intro') }}</p>

            <mat-form-field appearance="outline" subscriptSizing="dynamic">
              <mat-label>{{ t('user.agents.phoneCall.to') }}</mat-label>
              <input
                matInput
                type="tel"
                autocomplete="off"
                formControlName="to"
                placeholder="+49 30 1234567"
                data-testid="phone-call-to"
              />
              @if (form.controls.to | fieldError; as e) {
                <mat-error>{{ t(e.key, e.params) }}</mat-error>
              } @else {
                <mat-hint>{{ t('user.agents.phoneCall.toHint') }}</mat-hint>
              }
            </mat-form-field>

            @if (!loading() && numbers().length === 0) {
              <div class="notice" role="status" data-testid="phone-call-no-numbers">
                <mat-icon aria-hidden="true">info</mat-icon>
                <p>
                  {{ t('user.agents.phoneCall.noNumbers') }}
                  <a routerLink="/app/numbers" mat-dialog-close>{{ t('user.agents.phoneCall.toNumbers') }}</a>
                </p>
              </div>
            } @else {
              <mat-form-field appearance="outline" subscriptSizing="dynamic">
                <mat-label>{{ t('user.agents.phoneCall.from') }}</mat-label>
                <mat-select formControlName="from" data-testid="phone-call-from">
                  @for (number of numbers(); track number.id) {
                    <mat-option [value]="number.id">
                      {{ number.phoneNumber }}
                      @if (number.voiceAgentId === agentNumber) {
                        <span class="own">{{ t('user.agents.phoneCall.ownLine') }}</span>
                      } @else if (number.friendlyName) {
                        <span class="own">{{ number.friendlyName }}</span>
                      }
                    </mat-option>
                  }
                </mat-select>
              </mat-form-field>
            }

            @if (placeholders().length > 0) {
              <h3 class="section">{{ t('user.agents.phoneCall.variables') }}</h3>
              <p class="hint">{{ t('user.agents.phoneCall.variablesHint') }}</p>
              <div [formGroup]="variables" class="fields">
                @for (name of placeholders(); track name) {
                  <mat-form-field appearance="outline" subscriptSizing="dynamic">
                    <mat-label>{{ name }}</mat-label>
                    <input matInput [formControlName]="name" [attr.data-testid]="'phone-call-var-' + name" />
                    @if (variables.controls[name] | fieldError; as e) {
                      <mat-error>{{ t(e.key, e.params) }}</mat-error>
                    }
                  </mat-form-field>
                }
              </div>
            }

            @if (problem(); as key) {
              <div class="notice notice-error" role="alert" data-testid="phone-call-problem">
                <mat-icon aria-hidden="true">error</mat-icon>
                <p>{{ t(key) }}</p>
              </div>
            }
          </mat-dialog-content>
          <mat-dialog-actions align="end">
            <button mat-button mat-dialog-close type="button">{{ t('actions.cancel') }}</button>
            <button
              mat-flat-button
              type="submit"
              [disabled]="loading() || starting() || numbers().length === 0"
              data-testid="phone-call-start"
            >
              <mat-icon>call</mat-icon>
              {{ t('user.agents.phoneCall.start') }}
            </button>
          </mat-dialog-actions>
        </form>
      } @else {
        <mat-dialog-content>
          <div class="call" aria-live="polite" data-testid="phone-call-status">
            @if (stage() === 'calling') {
              <p class="call-line">
                {{ t('user.agents.phoneCall.calling', { number: dialled() }) }}
                <span class="clock">{{ clockText() }}</span>
              </p>
              <mat-progress-bar mode="indeterminate" />
              <p class="hint">
                {{ t(lost() ? 'user.agents.phoneCall.lost' : 'user.agents.phoneCall.closeHint') }}
              </p>
            } @else if (outcome(); as result) {
              <p class="call-line result" [class.failed]="!result.ok">
                <mat-icon aria-hidden="true">{{ result.ok ? 'check_circle' : 'error' }}</mat-icon>
                {{ t(result.key, result.params) }}
              </p>
            }
          </div>
        </mat-dialog-content>
        <mat-dialog-actions align="end">
          <button mat-button mat-dialog-close type="button">{{ t('actions.close') }}</button>
          @if (stage() === 'ended') {
            <button mat-stroked-button type="button" (click)="again()" data-testid="phone-call-again">
              {{ t('user.agents.phoneCall.again') }}
            </button>
            @if (call()?.conversationId; as conversationId) {
              <a
                mat-flat-button
                [routerLink]="['/app/conversations', conversationId]"
                mat-dialog-close
                data-testid="phone-call-conversation"
              >
                {{ t('user.agents.phoneCall.openConversation') }}
              </a>
            }
          }
        </mat-dialog-actions>
      }
    </ng-container>
  `,
  styles: `
    .fields {
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    .hint {
      margin: 0;
      color: var(--mat-sys-on-surface-variant);
      font: var(--mat-sys-body-medium);
      max-width: 60ch;
    }
    .section {
      margin: 8px 0 0;
      font: var(--mat-sys-title-small);
    }
    .own {
      margin-left: 8px;
      color: var(--mat-sys-on-surface-variant);
      font: var(--mat-sys-body-small);
    }
    .notice {
      display: flex;
      gap: 12px;
      align-items: flex-start;
      padding: 12px 16px;
      border-radius: 12px;
      background: var(--mat-sys-surface-container-high);
      color: var(--mat-sys-on-surface);
      font: var(--mat-sys-body-medium);
    }
    .notice p {
      margin: 0;
    }
    .notice mat-icon {
      flex: none;
    }
    .notice-error {
      background: var(--mat-sys-error-container);
      color: var(--mat-sys-on-error-container);
    }
    .call {
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    .call-line {
      display: flex;
      align-items: center;
      gap: 8px;
      margin: 0;
      font: var(--mat-sys-body-large);
    }
    .clock {
      margin-left: auto;
      color: var(--mat-sys-on-surface-variant);
      font-variant-numeric: tabular-nums;
    }
    .result mat-icon {
      color: var(--mat-sys-primary);
      flex: none;
    }
    .result.failed mat-icon {
      color: var(--mat-sys-error);
    }
  `,
})
export class AgentPhoneCallDialogComponent implements OnInit {
  readonly data = inject<AgentPhoneCallDialogData>(MAT_DIALOG_DATA);
  private readonly hub = inject(HubService);
  private readonly notify = inject(NotifyService);
  private readonly fb = inject(FormBuilder);

  /** The agent's number as the phone number list names it, to mark its own line. */
  readonly agentNumber = Number(this.data.agentId.replace(/^agent_/, ''));

  readonly loading = signal(true);
  readonly starting = signal(false);
  readonly stage = signal<Stage>('form');
  readonly numbers = signal<PhoneNumber[]>([]);
  readonly placeholders = signal<string[]>([]);
  /** A refusal of the service that belongs to no single field, as a translation key. */
  readonly problem = signal<string | null>(null);

  readonly placed = signal<PlacedCall | null>(null);
  readonly call = signal<CallState | null>(null);
  /** True once reading the call's status kept failing: the dialog stops asking. */
  readonly lost = signal(false);
  private readonly elapsed = signal(0);
  readonly clockText = computed(() => clock(this.elapsed()));
  readonly dialled = computed(() => this.placed()?.to ?? '');

  readonly form = this.fb.nonNullable.group({
    to: ['', [Validators.required, callableNumberValidator]],
    from: new FormControl<number | null>(null, Validators.required),
  });
  /** One field per placeholder of the agent's prompt, filled in once the agent is loaded. */
  variables: FormGroup<Record<string, FormControl<string>>> = this.fb.nonNullable.group({});

  private ticker: ReturnType<typeof setInterval> | null = null;
  private poller: ReturnType<typeof setTimeout> | null = null;
  private startedAt = 0;
  private failures = 0;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.stopFollowing());
    // A changed number makes an earlier refusal of the old one stale.
    this.form.controls.to.valueChanges.subscribe(() => this.problem.set(null));
  }

  ngOnInit(): void {
    void this.load();
  }

  /** What the finished call came to, as a text with an icon. */
  readonly outcome = computed<{ ok: boolean; key: string; params?: Record<string, unknown> } | null>(() => {
    const call = this.call();
    if (!call || this.stage() !== 'ended') return null;
    const base = 'user.agents.phoneCall.outcome.';
    if (call.status === 'completed') {
      return { ok: true, key: base + 'completed', params: { duration: clock(call.duration ?? 0) } };
    }
    if (call.status === 'failed')
      return { ok: false, key: base + 'failed.' + (call.failureReason ?? 'not_connected') };
    return { ok: false, key: base + call.status };
  });

  async start(): Promise<void> {
    if (this.stage() !== 'form' || this.starting()) return;
    if (this.form.invalid || this.variables.invalid) {
      this.form.markAllAsTouched();
      this.variables.markAllAsTouched();
      return;
    }
    const filled = Object.entries(this.variables.getRawValue()).map(([name, value]) => [name, value.trim()]);
    const body = {
      agentId: this.data.agentId,
      to: compactNumber(this.form.controls.to.value),
      fromPhoneNumberId: this.form.controls.from.value,
      ...(filled.length > 0 ? { variables: Object.fromEntries(filled) } : {}),
    };
    this.problem.set(null);
    this.starting.set(true);
    try {
      const placed = await firstValueFrom(this.hub.post<PlacedCall>('/calls', body));
      this.placed.set(placed);
      this.call.set(null);
      this.lost.set(false);
      this.failures = 0;
      this.stage.set('calling');
      this.startedAt = Date.now();
      this.elapsed.set(0);
      this.ticker = setInterval(() => this.elapsed.set((Date.now() - this.startedAt) / 1000), 1000);
      this.poll(placed.id);
    } catch (err) {
      this.refused(readApiError(err).code);
    } finally {
      this.starting.set(false);
    }
  }

  /** Back to the form with what was typed, to call again or to correct the number. */
  again(): void {
    this.stopFollowing();
    this.placed.set(null);
    this.call.set(null);
    this.stage.set('form');
  }

  private refused(code: string): void {
    if (code === 'invalid_number') {
      this.form.controls.to.setErrors({ phoneNumber: true });
      this.form.controls.to.markAsTouched();
    } else if (code === 'number_blocked') {
      this.form.controls.to.setErrors({ numberBlocked: true });
      this.form.controls.to.markAsTouched();
    } else {
      this.problem.set(REFUSALS[code] ?? this.notify.errorKey(code));
    }
  }

  private poll(id: number): void {
    this.poller = setTimeout(async () => {
      this.poller = null;
      try {
        const state = await firstValueFrom(this.hub.get<CallState>(`/calls/${id}`));
        this.failures = 0;
        this.call.set(state);
        if (!RUNNING.includes(state.status)) {
          this.stopFollowing();
          this.stage.set('ended');
          return;
        }
      } catch {
        this.failures += 1;
        if (this.failures >= POLL_FAILURES) {
          this.stopFollowing();
          this.lost.set(true);
          return;
        }
      }
      if (this.stage() === 'calling') this.poll(id);
    }, POLL_MS);
  }

  private stopFollowing(): void {
    if (this.poller) clearTimeout(this.poller);
    if (this.ticker) clearInterval(this.ticker);
    this.poller = null;
    this.ticker = null;
  }

  private async load(): Promise<void> {
    try {
      const [agent, numbers] = await Promise.all([
        firstValueFrom(this.hub.get<Agent>(`/agents/${this.data.agentId}`)),
        firstValueFrom(this.hub.list<PhoneNumber>('/phone-numbers', { perPage: 100 })),
      ]);
      const names = promptPlaceholders(agent.systemPrompt, agent.firstMessage);
      this.variables = this.fb.nonNullable.group(
        Object.fromEntries(
          names.map((name) => [
            name,
            this.fb.nonNullable.control('', [Validators.required, Validators.maxLength(2000)]),
          ]),
        ),
      );
      this.placeholders.set(names);
      // The agent's own line first, then the other numbers that may call.
      const usable = numbers
        .filter(canCall)
        .sort(
          (a, b) => Number(b.voiceAgentId === this.agentNumber) - Number(a.voiceAgentId === this.agentNumber),
        );
      this.numbers.set(usable);
      if (usable.length > 0) this.form.controls.from.setValue(usable[0].id);
    } catch (err) {
      this.notify.apiError(err);
    } finally {
      this.loading.set(false);
    }
  }
}
