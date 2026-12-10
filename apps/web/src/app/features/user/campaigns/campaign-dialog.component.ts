import {
  Component,
  computed,
  effect,
  type ElementRef,
  inject,
  type OnInit,
  signal,
  viewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSelectModule } from '@angular/material/select';
import { provideTranslocoScope, TranslocoDirective } from '@jsverse/transloco';
import { firstValueFrom } from 'rxjs';
import { readApiError } from '../../../core/errors/api-error';
import type { AgentSummary } from '../../../core/hub/hub.models';
import { HubService } from '../../../core/hub/hub.service';
import { NotifyService } from '../../../core/notify/notify.service';
import { formatIssues, parseRecipientLines, type RecipientIssue, serviceIssues } from './campaign-recipients';

/** How many problem lines the dialog lists before it only counts the rest. */
const SHOWN_ISSUES = 5;

/** What the dialog reports back: the campaign it created. */
export interface CampaignDialogResult {
  id: number;
}

@Component({
  selector: 'app-campaign-dialog',
  imports: [
    FormsModule,
    MatDialogModule,
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatProgressBarModule,
    MatSelectModule,
    TranslocoDirective,
  ],
  providers: [provideTranslocoScope('user')],
  template: `
    <ng-container *transloco="let t">
      <h2 mat-dialog-title>{{ t('user.campaigns.createTitle') }}</h2>
      <form (ngSubmit)="save()">
        <mat-dialog-content class="fields">
          @if (loading()) {
            <mat-progress-bar mode="indeterminate" />
          }
          <mat-form-field appearance="outline">
            <mat-label>{{ t('user.campaigns.name') }}</mat-label>
            <input
              matInput
              name="name"
              [ngModel]="name()"
              (ngModelChange)="name.set($event)"
              data-testid="campaign-name"
              required
            />
          </mat-form-field>

          <mat-form-field appearance="outline" subscriptSizing="dynamic">
            <mat-label>{{ t('user.campaigns.agent') }}</mat-label>
            <mat-select
              name="agent"
              [ngModel]="agentId()"
              (ngModelChange)="agentId.set($event)"
              data-testid="campaign-agent"
              required
            >
              @for (agent of agents(); track agent.id) {
                <mat-option [value]="agent.id">{{ agent.name }}</mat-option>
              }
            </mat-select>
            @if (!loading() && agents().length === 0) {
              <mat-hint>{{ t('user.campaigns.noAgents') }}</mat-hint>
            }
          </mat-form-field>

          <mat-form-field appearance="outline" subscriptSizing="dynamic">
            <mat-label>{{ t('user.campaigns.recipients') }}</mat-label>
            <textarea
              matInput
              rows="8"
              name="recipients"
              [ngModel]="recipients()"
              (ngModelChange)="recipients.set($event)"
              (blur)="checked.set(true)"
              placeholder="+49 30 1234567, Maria Beispiel"
              data-testid="campaign-recipients"
            ></textarea>
            <mat-hint>{{ t('user.campaigns.recipientsHint') }}</mat-hint>
          </mat-form-field>

          <p class="count" data-testid="campaign-count">
            {{ t('user.campaigns.recipientCount', { count: parsed().length }) }}
          </p>

          @if (issues().length > 0) {
            <div #notice class="notice" role="alert" data-testid="campaign-issues">
              <mat-icon aria-hidden="true">error</mat-icon>
              <div class="notice-body">
                <p class="notice-title">{{ t('user.campaigns.issuesTitle', { count: issues().length }) }}</p>
                <ul>
                  @for (issue of shownIssues(); track issue.line) {
                    <li>
                      {{ t('user.campaigns.issueLine', { line: issue.line, number: issue.number }) }}
                      {{
                        t(
                          issue.reason === 'blocked'
                            ? 'user.campaigns.issueBlocked'
                            : 'user.campaigns.issueFormat'
                        )
                      }}
                    </li>
                  }
                </ul>
                @if (issues().length > shownIssues().length) {
                  <p>
                    {{ t('user.campaigns.issuesMore', { count: issues().length - shownIssues().length }) }}
                  </p>
                }
                <p>
                  {{ t(hasBlocked() ? 'user.campaigns.issuesFixBlocked' : 'user.campaigns.issuesFixFormat') }}
                </p>
              </div>
            </div>
          }
        </mat-dialog-content>
        <mat-dialog-actions align="end">
          <button mat-button mat-dialog-close type="button">{{ t('actions.cancel') }}</button>
          <button mat-flat-button type="submit" [disabled]="!canSave()" data-testid="campaign-save">
            {{ t('user.campaigns.create') }}
          </button>
        </mat-dialog-actions>
      </form>
    </ng-container>
  `,
  styles: `
    .fields {
      display: flex;
      flex-direction: column;
      gap: 4px;
    }
    .count {
      color: var(--mat-sys-on-surface-variant);
      font: var(--mat-sys-body-small);
      margin: 0;
    }
    .notice {
      display: flex;
      gap: 12px;
      align-items: flex-start;
      margin-top: 8px;
      padding: 12px 16px;
      border-radius: 12px;
      background: var(--mat-sys-error-container);
      color: var(--mat-sys-on-error-container);
      font: var(--mat-sys-body-medium);
    }
    .notice mat-icon {
      flex: none;
    }
    .notice-body {
      display: flex;
      flex-direction: column;
      gap: 4px;
      min-width: 0;
    }
    .notice-body p,
    .notice-body ul {
      margin: 0;
    }
    .notice-body ul {
      padding-left: 18px;
      overflow-wrap: anywhere;
    }
    .notice-title {
      font-weight: 600;
    }
  `,
})
export class CampaignDialogComponent implements OnInit {
  private readonly dialogRef =
    inject<MatDialogRef<CampaignDialogComponent, CampaignDialogResult>>(MatDialogRef);
  private readonly hub = inject(HubService);
  private readonly notify = inject(NotifyService);

  readonly agents = signal<AgentSummary[]>([]);
  readonly loading = signal(false);
  readonly saving = signal(false);

  readonly name = signal('');
  readonly agentId = signal<string | null>(null);
  readonly recipients = signal('');

  /** True once the customer left the recipient field or tried to save: from then on problems show. */
  readonly checked = signal(false);
  /** What the service refused, and for which text, so an edit hides the outdated list. */
  private readonly refused = signal<{ text: string; issues: RecipientIssue[] } | null>(null);

  readonly lines = computed(() => parseRecipientLines(this.recipients()));
  readonly parsed = computed(() => this.lines().map((entry) => entry.recipient));
  readonly issues = computed<RecipientIssue[]>(() => {
    if (!this.checked()) return [];
    const format = formatIssues(this.lines());
    if (format.length > 0) return format;
    const refused = this.refused();
    return refused && refused.text === this.recipients() ? refused.issues : [];
  });
  readonly shownIssues = computed(() => this.issues().slice(0, SHOWN_ISSUES));
  readonly hasBlocked = computed(() => this.issues().some((issue) => issue.reason === 'blocked'));

  private readonly notice = viewChild<ElementRef<HTMLElement>>('notice');

  constructor() {
    // The list sits below the text area, often under the fold of the dialog: bring it into view
    // when it appears, without animation so reduced motion needs no extra case.
    effect(() => {
      this.notice()?.nativeElement.scrollIntoView?.({ block: 'nearest' });
    });
  }
  readonly canSave = computed(
    () =>
      this.name().trim().length > 0 && this.agentId() !== null && this.parsed().length > 0 && !this.saving(),
  );

  ngOnInit(): void {
    void this.loadAgents();
  }

  async save(): Promise<void> {
    const agentId = this.agentId();
    if (!this.canSave() || agentId === null) return;
    this.checked.set(true);
    if (formatIssues(this.lines()).length > 0) return;
    const text = this.recipients();
    const lines = this.lines();
    this.saving.set(true);
    try {
      const created = await firstValueFrom(
        this.hub.post<{ id: number }>('/batch-calling/campaigns', {
          name: this.name().trim(),
          agentId,
          recipients: lines.map((entry) => entry.recipient),
        }),
      );
      this.dialogRef.close({ id: created.id });
    } catch (err) {
      const error = readApiError(err);
      const issues = error.code === 'invalid_recipients' ? serviceIssues(error.details, lines) : [];
      if (issues.length > 0) this.refused.set({ text, issues });
      else this.notify.apiError(err);
    } finally {
      this.saving.set(false);
    }
  }

  private async loadAgents(): Promise<void> {
    this.loading.set(true);
    try {
      this.agents.set(await firstValueFrom(this.hub.list<AgentSummary>('/agents')));
    } catch (err) {
      this.notify.apiError(err);
    } finally {
      this.loading.set(false);
    }
  }
}
