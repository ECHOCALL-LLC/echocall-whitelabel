import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { provideRouter } from '@angular/router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { byTestId, submit, type } from '../../../testing/dom';
import { provideTestI18n, TEXTS, USER_TEXTS } from '../../../testing/i18n';
import {
  AgentPhoneCallDialogComponent,
  clock,
  promptPlaceholders,
} from './agent-phone-call-dialog.component';

const AGENT = {
  id: 'agent_7',
  name: 'Empfang',
  systemPrompt: 'Rufe {{kunde}} an wegen {{ termin }}. Heute ist {{system__time}}.',
  firstMessage: 'Guten Tag {{kunde}}',
};

const NUMBERS = [
  {
    id: 11,
    phoneNumber: '+4930111',
    friendlyName: 'Zentrale',
    status: 'active',
    supportsOutbound: true,
    voiceAgentId: 3,
    kycStatus: 'not_required',
  },
  {
    id: 12,
    phoneNumber: '+4930222',
    friendlyName: null,
    status: 'active',
    supportsOutbound: true,
    voiceAgentId: 7,
    kycStatus: 'approved',
  },
  { id: 13, phoneNumber: '+4930333', status: 'inactive', supportsOutbound: true, voiceAgentId: null },
  { id: 14, phoneNumber: '+4930444', status: 'active', supportsOutbound: false, voiceAgentId: null },
  {
    id: 15,
    phoneNumber: '+4930555',
    status: 'active',
    supportsOutbound: true,
    voiceAgentId: null,
    kycStatus: 'pending',
  },
];

const PLACED = {
  id: 41,
  status: 'initiated',
  agentId: 'agent_7',
  to: '+491701234567',
  fromPhoneNumberId: 12,
  createdAt: '2026-12-16T09:00:00.000Z',
};

const T = USER_TEXTS.agents.phoneCall;

/** Lets the promises inside the component settle before the DOM is read. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

describe('promptPlaceholders', () => {
  it('names each placeholder once, in order, without the ones the service fills itself', () => {
    expect(promptPlaceholders(AGENT.systemPrompt, AGENT.firstMessage)).toEqual(['kunde', 'termin']);
    expect(promptPlaceholders(null, undefined, '')).toEqual([]);
  });

  it('stops at the 30 values one call can carry', () => {
    const many = Array.from({ length: 40 }, (_, i) => `{{v${i}}}`).join(' ');
    expect(promptPlaceholders(many)).toHaveLength(30);
  });
});

describe('clock', () => {
  it('shows seconds the way a phone shows a running call', () => {
    expect(clock(0)).toBe('0:00');
    expect(clock(65.8)).toBe('1:05');
    expect(clock(-3)).toBe('0:00');
  });
});

describe('AgentPhoneCallDialogComponent', () => {
  let http: HttpTestingController;

  async function open(agent: object = AGENT, numbers: object[] = NUMBERS) {
    await TestBed.configureTestingModule({
      imports: [AgentPhoneCallDialogComponent, provideTestI18n()],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: MAT_DIALOG_DATA, useValue: { agentId: 'agent_7', agentName: 'Empfang' } },
        { provide: MatDialogRef, useValue: { close: () => undefined } },
      ],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(AgentPhoneCallDialogComponent);
    fixture.detectChanges();
    http.expectOne('/api/hub/agents/agent_7').flush(agent);
    http.expectOne((req) => req.url === '/api/hub/phone-numbers').flush({ data: numbers });
    await settle();
    await fixture.whenStable();
    return fixture;
  }

  function text(fixture: ComponentFixture<AgentPhoneCallDialogComponent>): string {
    return (fixture.nativeElement as HTMLElement).textContent ?? '';
  }

  /** Fills the form and submits it; under a fake clock pass the clock's own wait, whenStable never ends there. */
  async function fillAndStart(
    fixture: ComponentFixture<AgentPhoneCallDialogComponent>,
    to = '+49 170 123 45 67',
    wait: () => Promise<unknown> = () => fixture.whenStable(),
  ) {
    type(fixture, 'phone-call-to', to);
    type(fixture, 'phone-call-var-kunde', ' Frau Meier ');
    type(fixture, 'phone-call-var-termin', 'Dienstag');
    submit(fixture);
    await wait();
  }

  const tick = (ms = 0) => vi.advanceTimersByTimeAsync(ms);

  afterEach(() => {
    vi.useRealTimers();
    TestBed.resetTestingModule();
  });

  it('says what the call costs, offers only numbers that may call, the agent’s own line first', async () => {
    const fixture = await open();
    const component = fixture.componentInstance;

    expect(text(fixture)).toContain(T.intro);
    expect(component.numbers().map((n) => n.id)).toEqual([12, 11]);
    expect(component.form.controls.from.value).toBe(12);
    expect(component.placeholders()).toEqual(['kunde', 'termin']);
    expect(byTestId(fixture, 'phone-call-var-kunde')).toBeTruthy();
    http.verify();
  });

  it('places the call with the number written compactly and the values for this call', async () => {
    const fixture = await open();
    await fillAndStart(fixture);

    const request = http.expectOne('/api/hub/calls');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({
      agentId: 'agent_7',
      to: '+491701234567',
      fromPhoneNumberId: 12,
      variables: { kunde: 'Frau Meier', termin: 'Dienstag' },
    });
    request.flush(PLACED, { status: 201, statusText: 'Created' });
    await settle();
    await fixture.whenStable();

    expect(fixture.componentInstance.stage()).toBe('calling');
    expect(text(fixture)).toContain('+491701234567');
    expect(text(fixture)).toContain(T.closeHint);
    http.verify();
  });

  it('does not call a number that is not written internationally', async () => {
    const fixture = await open();
    await fillAndStart(fixture, '030 1234567');

    http.verify();
    expect(text(fixture)).toContain(TEXTS.validation.phoneNumber);
  });

  it('marks the number when the service refuses to call a premium or special number', async () => {
    const fixture = await open();
    await fillAndStart(fixture, '+49900123456');
    http
      .expectOne('/api/hub/calls')
      .flush(
        { error: { code: 'number_blocked', message: 'blocked' } },
        { status: 400, statusText: 'Bad Request' },
      );
    await settle();
    await fixture.whenStable();

    expect(fixture.componentInstance.stage()).toBe('form');
    expect(text(fixture)).toContain(TEXTS.validation.numberBlocked);
  });

  it('explains a caller number that still waits for its review', async () => {
    const fixture = await open();
    await fillAndStart(fixture);
    http
      .expectOne('/api/hub/calls')
      .flush(
        { error: { code: 'number_not_verified', message: 'pending' } },
        { status: 409, statusText: 'Conflict' },
      );
    await settle();
    await fixture.whenStable();

    expect(byTestId(fixture, 'phone-call-problem').textContent).toContain(T.errors.notVerified);
  });

  it('points to the phone numbers when none may call', async () => {
    const fixture = await open(AGENT, [NUMBERS[2], NUMBERS[3]]);

    expect(byTestId(fixture, 'phone-call-no-numbers').textContent).toContain(T.noNumbers);
    expect(byTestId<HTMLButtonElement>(fixture, 'phone-call-start').disabled).toBe(true);
  });

  it('follows the call until it is over and links to the conversation', async () => {
    const fixture = await open();
    vi.useFakeTimers();
    await fillAndStart(fixture, undefined, tick);
    http.expectOne('/api/hub/calls').flush(PLACED, { status: 201, statusText: 'Created' });
    await vi.advanceTimersByTimeAsync(0);

    await vi.advanceTimersByTimeAsync(4000);
    http.expectOne('/api/hub/calls/41').flush({ ...PLACED, status: 'in_progress' });
    await vi.advanceTimersByTimeAsync(4000);
    http
      .expectOne('/api/hub/calls/41')
      .flush({ ...PLACED, status: 'completed', duration: 83, conversationId: 'conv_9', failureReason: null });
    await vi.advanceTimersByTimeAsync(0);
    fixture.detectChanges();

    expect(fixture.componentInstance.stage()).toBe('ended');
    expect(text(fixture)).toContain('1:23');
    const link = byTestId<HTMLAnchorElement>(fixture, 'phone-call-conversation');
    expect(link.getAttribute('href')).toBe('/app/conversations/conv_9');
    await vi.advanceTimersByTimeAsync(8000);
    http.verify();
  });

  it('names why a call failed', async () => {
    const fixture = await open();
    vi.useFakeTimers();
    await fillAndStart(fixture, undefined, tick);
    http.expectOne('/api/hub/calls').flush(PLACED, { status: 201, statusText: 'Created' });
    await vi.advanceTimersByTimeAsync(4000);
    http.expectOne('/api/hub/calls/41').flush({ ...PLACED, status: 'failed', failureReason: 'busy' });
    await vi.advanceTimersByTimeAsync(0);
    fixture.detectChanges();

    expect(byTestId(fixture, 'phone-call-status').textContent).toContain(T.outcome.failed.busy);
    byTestId<HTMLButtonElement>(fixture, 'phone-call-again').click();
    fixture.detectChanges();
    expect(fixture.componentInstance.stage()).toBe('form');
    expect(fixture.componentInstance.form.controls.to.value).toBe('+49 170 123 45 67');
  });

  it('stops asking after the status could not be read three times', async () => {
    const fixture = await open();
    vi.useFakeTimers();
    await fillAndStart(fixture, undefined, tick);
    http.expectOne('/api/hub/calls').flush(PLACED, { status: 201, statusText: 'Created' });
    for (let i = 0; i < 3; i++) {
      await vi.advanceTimersByTimeAsync(4000);
      http.expectOne('/api/hub/calls/41').flush(null, { status: 502, statusText: 'Bad Gateway' });
    }
    await vi.advanceTimersByTimeAsync(8000);
    fixture.detectChanges();

    http.verify();
    expect(fixture.componentInstance.lost()).toBe(true);
    expect(text(fixture)).toContain(T.lost);
  });
});
