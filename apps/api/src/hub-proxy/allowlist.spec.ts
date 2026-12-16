import { describe, expect, it } from 'vitest';
import { matchCustomerCall } from './allowlist.js';

describe('matchCustomerCall', () => {
  it('accepts the customer surfaces of the hub', () => {
    expect(matchCustomerCall('GET', '/agents')).toBe(true);
    expect(matchCustomerCall('POST', '/agents')).toBe(true);
    expect(matchCustomerCall('PATCH', '/agents/agent_12')).toBe(true);
    expect(matchCustomerCall('POST', '/agents/12/knowledge/7/refresh')).toBe(true);
    expect(matchCustomerCall('GET', '/conversations')).toBe(true);
    expect(matchCustomerCall('POST', '/conversations/9/messages')).toBe(true);
    expect(matchCustomerCall('PATCH', '/notifications/read-all')).toBe(true);
    expect(matchCustomerCall('GET', '/billing/invoices')).toBe(true);
    expect(matchCustomerCall('DELETE', '/webhooks/3')).toBe(true);
    // Two language lists: the interface locales and the ones an agent can speak.
    expect(matchCustomerCall('GET', '/languages')).toBe(true);
    expect(matchCustomerCall('GET', '/languages/agent')).toBe(true);
    // What the assistants may do through one connected service.
    expect(matchCustomerCall('GET', '/integrations/7/permissions')).toBe(true);
    expect(matchCustomerCall('PUT', '/integrations/7/permissions')).toBe(true);
  });

  it('accepts the instant number purchase and closing a support request', () => {
    expect(matchCustomerCall('GET', '/phone-numbers/instant')).toBe(true);
    expect(matchCustomerCall('POST', '/phone-numbers/instant/7/purchase')).toBe(true);
    expect(matchCustomerCall('POST', '/phone-numbers/instant')).toBe(false);
    expect(matchCustomerCall('POST', '/tickets/7/close')).toBe(true);
    expect(matchCustomerCall('DELETE', '/tickets/7')).toBe(false);
  });

  it('accepts reading and choosing the warning mails, nothing else under the account', () => {
    expect(matchCustomerCall('GET', '/users/me/warning-mails')).toBe(true);
    expect(matchCustomerCall('PUT', '/users/me/warning-mails/numbers')).toBe(true);
    expect(matchCustomerCall('PUT', '/users/me/warning-mails/customer_orders')).toBe(true);
    expect(matchCustomerCall('PATCH', '/users/me/warning-mails/numbers')).toBe(false);
    expect(matchCustomerCall('PUT', '/users/me/warning-mails')).toBe(false);
    expect(matchCustomerCall('GET', '/users/me/billing-address')).toBe(false);
  });

  it('accepts reading and changing the summary of one agent, nothing more', () => {
    expect(matchCustomerCall('GET', '/agents/agent_12/call-summary')).toBe(true);
    expect(matchCustomerCall('PATCH', '/agents/12/call-summary')).toBe(true);
    expect(matchCustomerCall('PUT', '/agents/12/call-summary')).toBe(false);
    expect(matchCustomerCall('DELETE', '/agents/12/call-summary')).toBe(false);
    expect(matchCustomerCall('POST', '/agents/12/call-summary')).toBe(false);
    expect(matchCustomerCall('GET', '/agents/12/call-summary/1')).toBe(false);
  });

  it('accepts placing one call and following it, nothing else under calls', () => {
    expect(matchCustomerCall('POST', '/calls')).toBe(true);
    expect(matchCustomerCall('GET', '/calls/41')).toBe(true);
    expect(matchCustomerCall('GET', '/calls')).toBe(false);
    expect(matchCustomerCall('DELETE', '/calls/41')).toBe(false);
    expect(matchCustomerCall('POST', '/calls/41')).toBe(false);
  });

  it('accepts the services catalog and the own orders, never changing an order', () => {
    expect(matchCustomerCall('GET', '/billing/services')).toBe(true);
    expect(matchCustomerCall('POST', '/billing/services/orders')).toBe(true);
    expect(matchCustomerCall('GET', '/billing/services/orders')).toBe(true);
    expect(matchCustomerCall('POST', '/billing/services/orders/41/answered')).toBe(true);
    expect(matchCustomerCall('POST', '/billing/services')).toBe(false);
    expect(matchCustomerCall('GET', '/billing/services/orders/41')).toBe(false);
    expect(matchCustomerCall('POST', '/billing/services/orders/41/cancel')).toBe(false);
    expect(matchCustomerCall('POST', '/billing/services/orders/41/status')).toBe(false);
  });

  it('refuses everything not listed', () => {
    expect(matchCustomerCall('GET', '/resellers/customers')).toBe(false);
    expect(matchCustomerCall('POST', '/provisioning/create')).toBe(false);
    expect(matchCustomerCall('GET', '/users/me')).toBe(false);
    expect(matchCustomerCall('POST', '/billing/plans/3/checkout')).toBe(false);
    expect(matchCustomerCall('GET', '/billing/invoices/9/pdf')).toBe(false);
    expect(matchCustomerCall('DELETE', '/agents')).toBe(false);
    expect(matchCustomerCall('GET', '/health')).toBe(false);
    expect(matchCustomerCall('POST', '/languages/agent')).toBe(false);
    expect(matchCustomerCall('PATCH', '/integrations/7/permissions')).toBe(false);
    expect(matchCustomerCall('DELETE', '/integrations/7/permissions')).toBe(false);
    expect(matchCustomerCall('PUT', '/integrations/7')).toBe(false);
  });

  it('refuses path tricks', () => {
    expect(matchCustomerCall('GET', '/agents/../resellers/customers')).toBe(false);
    expect(matchCustomerCall('GET', '//agents')).toBe(false);
    expect(matchCustomerCall('GET', 'agents')).toBe(false);
    expect(matchCustomerCall('GET', '/agents/1/2/3')).toBe(false);
  });
});
