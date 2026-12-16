/**
 * The operator proxy forwards exactly these hub calls, nothing else. Every
 * entry runs in the portal operator's own context (no act-as header), so the
 * hub answers as the reseller behind the configured API key.
 *
 * Deliberately not on the list, and therefore 404 for the browser:
 * - POST /resellers/credits/purchase and POST /resellers/credits/deduct: buying
 *   and burning operator credit is a payment flow and stays in the hub.
 * - GET /resellers/billing/keys: would hand the operator's payment secrets to a
 *   browser session.
 * - POST /resellers/customers/{id}/credits: superseded by the balance endpoints,
 *   which write the same ledger with a proper reason.
 * - every write on a customer (create, update, suspend, unsuspend, delete):
 *   each of them has to change the hub account and the portal login together,
 *   which is what /api/admin/customers does. Forwarding them raw would let the
 *   browser create a customer nobody can sign in as, or delete one whose portal
 *   login still works.
 * - GET /resellers/invoices/{id}/pdf: the hub answers a proxied call with a link
 *   to one of its own session-protected routes, which a portal browser cannot
 *   read. /api/admin/invoices/{id}/pdf fetches the document itself instead.
 * - everything outside /resellers: the customer surfaces belong to the customer
 *   proxy, which scopes them to the signed-in customer. The exceptions below read
 *   the operator's own account (agent language names, warning mails).
 */

/** One path segment: hub ids are numeric or prefixed (agent_12), never contain a slash. */
const ID = String.raw`[A-Za-z0-9_-]+`;

/** methods, path template ({id} stands for one id segment) */
const RULES: readonly (readonly [string, string])[] = [
  ['GET', '/resellers/stats'],
  ['GET', '/resellers/balance'],
  ['GET', '/resellers/balance-status'],
  ['GET', '/resellers/credits/balance'],
  ['GET', '/resellers/credits/transactions'],

  ['GET', '/resellers/customers'],
  ['GET', '/resellers/customers/{id}'],
  ['GET', '/resellers/customers/{id}/balance'],
  ['POST', '/resellers/customers/{id}/balance/add'],
  ['POST', '/resellers/customers/{id}/balance/subtract'],
  ['GET', '/resellers/customers/{id}/transactions'],
  ['GET', '/resellers/customers/{id}/subscriptions'],
  ['GET', '/resellers/customers/{id}/usage'],

  ['GET|POST', '/resellers/plans'],
  ['PATCH|DELETE', '/resellers/plans/{id}'],
  ['GET|PATCH', '/resellers/pricing'],
  ['GET', '/resellers/pricing/suggestions'],
  ['PUT', '/resellers/pricing/number-markup'],

  ['GET|POST', '/resellers/subscriptions'],
  ['GET', '/resellers/subscriptions/count'],
  ['POST', '/resellers/subscriptions/{id}/cancel'],
  ['POST', '/resellers/subscriptions/{id}/cancel-immediate'],

  ['GET', '/resellers/addons/packages'],
  ['GET', '/resellers/addons/purchases'],
  ['GET', '/resellers/addons/stats'],
  ['POST', '/resellers/addons/sell'],

  ['GET|POST', '/resellers/invoices'],
  ['GET', '/resellers/invoices/{id}'],
  ['POST', '/resellers/invoices/{id}/mark-sent'],
  ['POST', '/resellers/invoices/{id}/mark-paid'],
  // Mails the invoice to the address on file for its customer; the recipients
  // are never taken from the request, only subject, text and the copy to self.
  ['GET', '/resellers/invoices/{id}/email-preview'],
  ['POST', '/resellers/invoices/{id}/send'],

  // The services the operator sells: platform offers switched on and priced,
  // their own services, and the orders that arrive with a ticket.
  ['GET', '/resellers/services/offers'],
  ['PUT', '/resellers/services/offers/{id}'],
  ['GET|POST', '/resellers/services/own'],
  ['PUT|DELETE', '/resellers/services/own/{id}'],
  ['GET', '/resellers/services/orders/by-ticket/{id}'],
  ['POST', '/resellers/services/orders/{id}/status'],
  ['POST', '/resellers/services/orders/{id}/cancel'],
  ['POST', '/resellers/services/orders/{id}/forward'],

  ['GET', '/resellers/phone-numbers/available'],
  ['GET', '/resellers/phone-numbers/assigned'],
  ['POST', '/resellers/phone-numbers/import'],
  ['POST', '/resellers/phone-numbers/{id}/assign'],
  ['POST', '/resellers/phone-numbers/{id}/release'],
  ['PATCH', '/resellers/phone-numbers/{id}/sale'],
  ['DELETE', '/resellers/phone-numbers/{id}'],
  // The portal's number stock (API 1.26.0): the service's free numbers on offer,
  // buying one from the portal balance, and handing a free one back.
  ['GET', '/resellers/phone-numbers/stock-offers'],
  ['POST', '/resellers/phone-numbers/stock'],
  ['POST', '/resellers/phone-numbers/{id}/return'],

  ['GET', '/resellers/tickets'],
  ['GET|PATCH', '/resellers/tickets/{id}'],
  ['POST', '/resellers/tickets/{id}/reply'],
  ['POST', '/resellers/tickets/{id}/escalate'],

  ['GET', '/resellers/analytics/usage'],
  ['GET', '/resellers/analytics/revenue'],

  ['GET', '/resellers/settings'],
  ['PATCH', '/resellers/settings/company'],
  // The mail server the service sends this operator's invoices and ticket mails
  // through. The hub never hands the stored password back; a save without one
  // keeps it. The connection test without saving is left out: it needs the
  // password typed again, and a test mail through the saved server says more.
  ['GET|PUT', '/resellers/smtp'],
  ['GET', '/resellers/smtp/effective'],
  ['POST', '/resellers/smtp/test-email'],
  ['PATCH', '/resellers/settings/payment-keys'],
  ['GET|PATCH', '/resellers/settings/logo'],
  ['GET|PATCH', '/resellers/company'],

  ['GET', '/resellers/activity-log'],
  ['GET', '/resellers/voice-agents'],
  ['GET', '/resellers/chatbots'],

  // Names the language code every agent row carries.
  ['GET', '/languages/agent'],

  // Where the operator's telephone system sends the calls of an imported SIP
  // trunk number (API 1.29.0): gateway host, IP, ports and the Request-URI.
  ['GET', '/phone-numbers/sip-connection'],

  // Which warnings reach the connected account by email (the portal balance, the
  // purchases of its customers), and how often. The hub answers for the key's owner.
  ['GET', '/users/me/warning-mails'],
  ['PUT', '/users/me/warning-mails/{id}'],
];

interface CompiledRule {
  methods: Set<string>;
  pattern: RegExp;
}

const COMPILED: CompiledRule[] = RULES.map(([methods, template]) => ({
  methods: new Set(methods.split('|')),
  pattern: new RegExp(`^${template.replaceAll('{id}', ID)}$`),
}));

/** True when the operator proxy may forward this call. The path must be the bare hub path without a query. */
export function matchOperatorCall(method: string, hubPath: string): boolean {
  if (hubPath.includes('..') || hubPath.includes('//') || !hubPath.startsWith('/')) return false;
  return COMPILED.some((rule) => rule.methods.has(method) && rule.pattern.test(hubPath));
}
