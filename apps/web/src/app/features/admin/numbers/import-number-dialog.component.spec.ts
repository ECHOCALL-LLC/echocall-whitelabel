import { Clipboard } from '@angular/cdk/clipboard';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { MatDialogRef } from '@angular/material/dialog';
import { byTestId } from '../../../testing/dom';
import { ADMIN_TEXTS, provideTestI18n, TEXTS } from '../../../testing/i18n';
import { ImportNumberDialogComponent } from './import-number-dialog.component';

const PATH = '/api/admin/hub/resellers/phone-numbers/import';
const GATEWAY_PATH = '/api/admin/hub/phone-numbers/sip-connection';

/** What the hub answers while the platform runs no SIP gateway. */
const NO_GATEWAY = {
  data: {
    viaGateway: false,
    host: null,
    ip: null,
    udpTcpPort: null,
    tlsPort: null,
    transports: null,
    rtpPorts: null,
    requestUriPattern: null,
    registration: null,
  },
};

const GATEWAY = {
  data: {
    viaGateway: true,
    host: 'sip.example.net',
    ip: '203.0.113.7',
    udpTcpPort: 5060,
    tlsPort: 5061,
    transports: ['udp', 'tcp', 'tls'],
    rtpPorts: '20000-20999',
    requestUriPattern: 'sip:{phoneNumber}@sip.example.net',
    registration: false,
  },
};

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

describe('ImportNumberDialogComponent', () => {
  let http: HttpTestingController;
  let closed: unknown;
  let copiedText: string | null;

  beforeEach(async () => {
    closed = undefined;
    copiedText = null;
    await TestBed.configureTestingModule({
      imports: [ImportNumberDialogComponent, provideTestI18n()],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: Clipboard,
          useValue: {
            copy: (text: string) => {
              copiedText = text;
              return true;
            },
          },
        },
        {
          provide: MatDialogRef,
          useValue: {
            close: (value: unknown) => {
              closed = value;
            },
          },
        },
      ],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  /** Opens the dialog and answers its question about the SIP gateway. */
  async function render(gateway: { body: object; status?: number } = { body: NO_GATEWAY }) {
    const fixture = TestBed.createComponent(ImportNumberDialogComponent);
    await fixture.whenStable();
    const status = gateway.status ?? 200;
    http.expectOne(GATEWAY_PATH).flush(gateway.body, { status, statusText: status === 200 ? 'OK' : 'Error' });
    await settle();
    fixture.detectChanges();
    return fixture;
  }

  const G = ADMIN_TEXTS.numbers.importDialog.gateway;

  it('shows where the phone system sends its calls, with the typed number in the Request-URI', async () => {
    const fixture = await render({ body: GATEWAY });
    const block = () => byTestId(fixture, 'sip-gateway').textContent ?? '';

    expect(block()).toContain(G.title);
    expect(block()).toContain('sip.example.net');
    expect(block()).toContain('203.0.113.7');
    expect(block()).toContain('UDP/TCP 5060 · TLS 5061');
    expect(block()).toContain('UDP 20000-20999');
    expect(block()).toContain('sip:{phoneNumber}@sip.example.net');

    fixture.componentInstance.form.patchValue({ phoneNumber: '+49 30 111222' });
    fixture.detectChanges();
    expect(block()).toContain('sip:+4930111222@sip.example.net');

    byTestId<HTMLButtonElement>(fixture, 'copy-requestUri').click();
    fixture.detectChanges();
    expect(copiedText).toBe('sip:+4930111222@sip.example.net');
    expect(byTestId(fixture, 'copy-requestUri').getAttribute('aria-label')).toContain(TEXTS.actions.copied);
  });

  it('leaves the gateway out while the platform runs none', async () => {
    const fixture = await render();

    expect(fixture.nativeElement.querySelector('[data-testid="sip-gateway"]')).toBeNull();
  });

  it('still imports a trunk when the gateway cannot be read', async () => {
    const fixture = await render({ body: { error: { code: 'upstream_error' } }, status: 502 });

    expect(fixture.nativeElement.querySelector('[data-testid="sip-gateway"]')).toBeNull();
    fixture.componentInstance.form.patchValue({
      phoneNumber: '+4930111222',
      label: 'Berlin',
      address: 'sip.example.com',
    });
    void fixture.componentInstance.submit();
    await settle();
    http
      .expectOne(PATH)
      .flush({ success: true, phoneNumberId: 'pn_1', localId: 9 }, { status: 201, statusText: 'Created' });
    await settle();
    expect(closed).toEqual({ phoneNumber: '+4930111222' });
  });

  it('keeps the gateway to the trunk connection', async () => {
    const fixture = await render({ body: GATEWAY });

    fixture.componentInstance.form.patchValue({ provider: 'twilio' });
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[data-testid="sip-gateway"]')).toBeNull();
  });

  it('sends the trunk configuration and nothing of the other connection', async () => {
    const fixture = await render();

    fixture.componentInstance.form.patchValue({
      phoneNumber: '+4930111222',
      label: 'Berlin',
      supportsOutbound: false,
      provider: 'sip_trunk',
      address: 'sip.example.com',
      transport: 'tls',
      mediaEncryption: 'required',
      outboundUsername: 'out',
      outboundPassword: 'out-secret',
      allowedAddresses: '198.51.100.1, 198.51.100.2',
    });

    void fixture.componentInstance.submit();
    await settle();
    const request = http.expectOne(PATH);

    expect(request.request.body).toEqual({
      phoneNumber: '+4930111222',
      label: 'Berlin',
      supportsInbound: true,
      supportsOutbound: false,
      provider: 'sip_trunk',
      sipTrunk: {
        outbound: {
          address: 'sip.example.com',
          transport: 'tls',
          mediaEncryption: 'required',
          username: 'out',
          password: 'out-secret',
        },
        inbound: {
          allowedAddresses: ['198.51.100.1', '198.51.100.2'],
          mediaEncryption: 'required',
        },
      },
    });

    request.flush(
      { success: true, phoneNumberId: 'pn_1', localId: 9 },
      { status: 201, statusText: 'Created' },
    );
    await settle();

    expect(closed).toEqual({ phoneNumber: '+4930111222' });
  });

  it('sends the carrier account when that connection is chosen', async () => {
    const fixture = await render();

    fixture.componentInstance.form.patchValue({
      phoneNumber: '+4940333444',
      label: 'Hamburg',
      provider: 'twilio',
      sid: 'AC123',
      token: 'token-secret',
    });

    void fixture.componentInstance.submit();
    await settle();
    const request = http.expectOne(PATH);

    expect(request.request.body).toEqual({
      phoneNumber: '+4940333444',
      label: 'Hamburg',
      supportsInbound: true,
      supportsOutbound: true,
      provider: 'twilio',
      twilio: { sid: 'AC123', token: 'token-secret' },
    });

    request.flush(
      { success: true, phoneNumberId: 'pn_2', localId: 10 },
      { status: 201, statusText: 'Created' },
    );
    await settle();
  });

  it('keeps no credential in the form once the import went through', async () => {
    const fixture = await render();
    const page = fixture.componentInstance;

    page.form.patchValue({
      phoneNumber: '+4930111222',
      label: 'Berlin',
      address: 'sip.example.com',
      outboundPassword: 'out-secret',
      inboundPassword: 'in-secret',
    });

    void page.submit();
    await settle();
    http
      .expectOne(PATH)
      .flush({ success: true, phoneNumberId: 'pn_1', localId: 9 }, { status: 201, statusText: 'Created' });
    await settle();

    const value = page.form.getRawValue();
    expect(value.outboundPassword).toBe('');
    expect(value.inboundPassword).toBe('');
  });

  it('keeps what was typed when the hub refuses the import', async () => {
    const fixture = await render();
    const page = fixture.componentInstance;

    page.form.patchValue({
      phoneNumber: '+4930111222',
      label: 'Berlin',
      address: 'sip.example.com',
      outboundPassword: 'out-secret',
    });

    void page.submit();
    await settle();
    http
      .expectOne(PATH)
      .flush({ error: { code: 'precondition_failed' } }, { status: 412, statusText: 'Precondition Failed' });
    await settle();

    expect(closed).toBeUndefined();
    expect(page.form.getRawValue().outboundPassword).toBe('out-secret');
    expect(page.busy()).toBe(false);
  });

  it('does not call the hub without a trunk address', async () => {
    const fixture = await render();

    fixture.componentInstance.form.patchValue({ phoneNumber: '+4930111222', label: 'Berlin' });
    await fixture.componentInstance.submit();
    await settle();
    fixture.detectChanges();

    http.expectNone(PATH);
    expect(fixture.componentInstance.form.controls.address.errors).toEqual({ required: true });
    expect(fixture.nativeElement.querySelector('mat-error')?.textContent?.trim()).toBe(
      TEXTS.validation.required,
    );
  });

  it('refuses a number that is not in international notation', async () => {
    const fixture = await render();

    fixture.componentInstance.form.patchValue({
      phoneNumber: '030 111222',
      label: 'Berlin',
      address: 'sip.example.com',
    });
    await fixture.componentInstance.submit();
    await settle();

    http.expectNone(PATH);
    expect(fixture.componentInstance.form.controls.phoneNumber.errors).toEqual({ phoneNumber: true });
  });

  it('says what is missing instead of doing nothing when the form is submitted empty', async () => {
    const fixture = await render();

    await fixture.componentInstance.submit();
    await settle();
    fixture.detectChanges();
    const errors = Array.from(fixture.nativeElement.querySelectorAll('mat-error') as NodeListOf<HTMLElement>);

    http.expectNone(PATH);
    expect(errors.length).toBeGreaterThan(0);
    expect(errors.map((error) => error.textContent?.trim())).toContain(TEXTS.validation.required);
  });

  it('does not call the hub without the carrier credentials', async () => {
    const fixture = await render();

    fixture.componentInstance.form.patchValue({
      phoneNumber: '+4930111222',
      label: 'Berlin',
      provider: 'twilio',
      sid: 'AC123',
    });
    await fixture.componentInstance.submit();
    await settle();
    fixture.detectChanges();

    http.expectNone(PATH);
    expect(fixture.componentInstance.form.controls.token.errors).toEqual({ required: true });
    expect(fixture.nativeElement.querySelector('mat-error')?.textContent?.trim()).toBe(
      TEXTS.validation.required,
    );
  });

  it('demands only the fields of the connection that is chosen', async () => {
    const fixture = await render();
    const form = fixture.componentInstance.form;

    form.patchValue({ phoneNumber: '+4930111222', label: 'Berlin' });
    expect(form.controls.address.errors).toEqual({ required: true });

    form.patchValue({ provider: 'twilio', sid: 'AC123', token: 'tok' });
    expect(form.controls.address.errors).toBeNull();
    expect(form.valid).toBe(true);
  });
});
