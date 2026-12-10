import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { MatDialogRef } from '@angular/material/dialog';
import { provideTestI18n } from '../../../testing/i18n';
import { CampaignDialogComponent } from './campaign-dialog.component';

const AGENT = { id: 'agent_3', name: 'Empfang', isActive: true };

describe('CampaignDialogComponent', () => {
  let http: HttpTestingController;
  let closed: unknown;

  beforeEach(async () => {
    closed = undefined;
    await TestBed.configureTestingModule({
      imports: [CampaignDialogComponent, provideTestI18n()],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: MatDialogRef, useValue: { close: (value: unknown) => (closed = value) } },
      ],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  async function render() {
    const fixture = TestBed.createComponent(CampaignDialogComponent);
    await fixture.whenStable();
    http.expectOne('/api/hub/agents').flush({ data: [AGENT] });
    await new Promise((resolve) => setTimeout(resolve, 0));
    await fixture.whenStable();
    return fixture;
  }

  it('offers the customer their voice agents', async () => {
    const fixture = await render();

    expect(fixture.componentInstance.agents()).toEqual([AGENT]);
  });

  it('counts the recipients while they are pasted', async () => {
    const fixture = await render();

    fixture.componentInstance.recipients.set('+4930111\n+4930222, Jan');
    await fixture.whenStable();

    expect(fixture.componentInstance.parsed().length).toBe(2);
    expect(fixture.nativeElement.querySelector('[data-testid="campaign-count"]').textContent).toContain('2');
  });

  it('refuses to save without a name, an agent or recipients', async () => {
    const fixture = await render();
    const component = fixture.componentInstance;

    expect(component.canSave()).toBe(false);

    component.name.set('Rueckrufaktion');
    expect(component.canSave()).toBe(false);

    component.agentId.set('agent_3');
    expect(component.canSave()).toBe(false);

    component.recipients.set('+4930111');
    expect(component.canSave()).toBe(true);
  });

  it('sends the parsed recipients and reports the new campaign', async () => {
    const fixture = await render();
    const component = fixture.componentInstance;
    component.name.set('Rueckrufaktion');
    component.agentId.set('agent_3');
    component.recipients.set('+4930111222, Maria\n+4930222333');

    const pending = component.save();
    const request = http.expectOne('/api/hub/batch-calling/campaigns');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({
      name: 'Rueckrufaktion',
      agentId: 'agent_3',
      recipients: [{ phoneNumber: '+4930111222', name: 'Maria' }, { phoneNumber: '+4930222333' }],
    });
    request.flush({ id: 9, name: 'Rueckrufaktion', status: 'draft' });
    await pending;

    expect(closed).toEqual({ id: 9 });
  });

  it('lists numbers without the international format and sends nothing', async () => {
    const fixture = await render();
    const component = fixture.componentInstance;
    component.name.set('Rueckrufaktion');
    component.agentId.set('agent_3');
    component.recipients.set('+4930111222\n030 1234567, Maria');

    await component.save();
    await fixture.whenStable();

    http.expectNone('/api/hub/batch-calling/campaigns');
    const notice = fixture.nativeElement.querySelector('[data-testid="campaign-issues"]');
    expect(notice.textContent).toContain('Line 2, 030 1234567:');
    expect(notice.textContent).toContain('not in international format.');
    expect(closed).toBeUndefined();
  });

  it('shows the numbers the service refused next to the list, until the list changes', async () => {
    const fixture = await render();
    const component = fixture.componentInstance;
    component.name.set('Rueckrufaktion');
    component.agentId.set('agent_3');
    component.recipients.set('+4930111222\n\n+49 900 1234567, Gewinnspiel');

    const pending = component.save();
    http.expectOne('/api/hub/batch-calling/campaigns').flush(
      {
        error: {
          code: 'invalid_recipients',
          message: '1 recipient cannot be called',
          details: [{ row: 2, number: '+49 900 1234567', code: 'number_blocked' }],
        },
      },
      { status: 400, statusText: 'Bad Request' },
    );
    await pending;
    await fixture.whenStable();

    const notice = fixture.nativeElement.querySelector('[data-testid="campaign-issues"]');
    expect(notice.textContent).toContain('Line 3, +49 900 1234567:');
    expect(notice.textContent).toContain('premium-rate or service number, blocked.');
    expect(notice.textContent).toContain('Remove these lines');
    expect(closed).toBeUndefined();

    component.recipients.set('+4930111222');
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelector('[data-testid="campaign-issues"]')).toBeNull();
  });
});
