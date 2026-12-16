# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this
project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.6.0] - 2026-12-16

### Added

- Services. The operator sets a price of their own on every service of the platform or
  switches it off, creates services of their own with variants, questions and a
  turnaround, and works each order from its ticket: start, ask back, finish, cancel with a
  refund, or hand it to the platform after a confirmation that names the amount. Customers
  order services from their account and answer the questions there.
- Invoices go to the customer by email from the invoice page, with a preview of the mail
  first. The mail can end with a link to the portal's sign-in page; the dialog shows that
  line in the language of the mail before it goes out.
- The billing details of a customer, a tax exemption note included, are edited in a dialog
  on the customer page.
- Users choose their warning mails, agents show and set the call summary, conversations
  show the billed minutes, and a failed number purchase names its reason.
- The service tab of the settings sets up the mail server for invoices and ticket mails:
  which server mails go through right now, the result of the last test, a test mail to the
  signed in admin, and a stored password that stays as it is unless a new one is typed.
- The same tab sets whether new mail templates of the customers start anonymous.
- When no mail server is set up, the invoice mail dialog links straight to that section.
- The overview, and an order the balance does not cover, link to the page of the service
  where the operator buys credit.
- A number stock. The operator buys a platform number into the portal's stock from the
  balance, with the monthly price and the VAT named before anything is bought, offers it to
  the customers at the platform price plus the markup, and gives it back to the platform
  when it is no longer needed.
- Handing a number to a customer can bill it: the customer then pays the operator's price
  from their balance, the first month at once and every month after, invoiced in the
  operator's name. That needs the operator's own payment details at the service; until
  then the choice is off and says why.
- These need API version 1.26.0 at the service.
- An agent places a real call. "Have it call" on the agent page lets the saved agent call
  one number now: the customer chooses the number it calls from, fills in a field for each
  placeholder in the agent's instructions, and follows the call until it ends, with its
  duration and a link to the conversation, or with the reason it failed. The portal passes
  on only placing a call and reading its state (`POST /calls`, `GET /calls/{id}`); the
  minutes are billed to the customer like those of any call. Needs API version 1.37.0 at
  the service.
- Importing a SIP trunk number shows where the operator's phone system sends its calls
  when the service runs a SIP gateway: host, IP address, ports, the media range and the
  Request-URI with the typed number, each to copy. The admin proxy passes on that one read
  (`GET /phone-numbers/sip-connection`). Needs API version 1.29.0 at the service; without
  a gateway the block stays hidden.

### Fixed

- An agent or chatbot created in the service's own dashboard opened with an empty language
  model field: the service stores `echocall-voice` and `echocall-smart` lowercase, the select
  offered another casing. The select uses the lowercase ids now and maps a stored value in
  any casing onto them.
- A test call or voice sample that could not start showed only the generic error. The
  portal now says what went wrong: the agent has not been saved yet, a test call is already
  running on the account, no voice minutes are left, or the service is not available right
  now. In English, German and French.
- The number pool offered Remove and Take back on numbers the service refuses them for,
  which ended in a generic error. Remove now shows on the operator's own numbers only, and
  Take back on their own and bought numbers only.
- An invalid VAT ID, a failed payment and a number a customer still holds now get a
  message of their own instead of the generic error. A VAT ID the service refuses in the
  company details is also marked on its field.
- The warning mail settings showed the new warning about a failed automatic top-up with
  its internal key instead of a name. It now has its own name and description in English,
  German and French, and a warning the service adds later stays hidden until the portal
  knows how to name it.
- Booking more than 100,000 EUR onto or off a customer's balance in one step ended in a
  generic error. The amount field now says the limit before anything is sent, and every
  number field with an upper limit names it instead of calling the input invalid.
- A campaign list with a number the service refuses ended in a generic error. Since API
  version 1.37.0 the service calls numbers in every country and refuses only premium-rate,
  shared-cost, satellite and other service numbers and numbers that are not in
  international format. The campaign dialog now lists those lines with their line number
  and the reason: a number without plus and country code is named before anything is
  sent, a blocked number as soon as the service refuses it, and the list goes away when
  it is edited. The field hint asks for the international format, and starting a draft
  that holds such a number says what to do instead of the generic error. In English,
  German and French.

### Changed

- The typed client was regenerated from API version 1.40.0. What the service changed since
  1.21.0, as far as the portal is concerned:
  - 1.22.0: the number inventory says whose number it is and whether customers can buy it,
    closing a ticket takes `ticket_12` as well as the bare number, and the test call says
    that its time limit shrinks when fewer voice minutes are left.
  - 1.26.0: resellers keep a number stock and bill numbers on to their customers.
  - 1.27.0: an invalid VAT ID is refused with `invalid_vat_id`.
  - 1.29.0: the service names the connection details of its SIP gateway.
  - 1.30.0: the service knows the warning about a failed automatic top-up.
  - 1.31.0: a balance booking can name its kind, and a deduction larger than the balance
    is refused.
  - 1.34.0: only the way AI apps reach the API changed.
  - 1.35.0 and 1.36.0: single calls (`POST /calls`), which the portal now offers, and
    actions of connected integrations, which it does not offer yet.
  - 1.37.0: campaigns and single calls reach every country, and a list with a blocked
    number is refused as a whole with `invalid_recipients`, naming the rows.
  - 1.38.0: the profile (`GET /users/me`) names the billing mode and the Crew package, and
    a top-up of a direct customer during the free trial is refused with
    `TOPUP_NEEDS_PAYG`; partner accounts and the portal are not affected.
  - 1.39.0: language models are stored and answered lowercase, and only the phone numbers
    the account owns are listed, read and changed.
  - 1.40.0: the purchase of EchoCall Crew AI credit (`POST /crew/ai-credit`), which only
    EchoCall Crew's own connection may call; the portal does not use it.
- The table of handed out numbers says for each number whether the customer pays for it,
  instead of its monthly price.
- The upgrade needs no database migration and no new setting.

### Security

- `npm audit --omit=dev` is clean. In the development tools `cross-spawn` moved to 7.1.2
  and `css-what` to 8.1.0.

## [0.5.0] - 2026-11-11

### Added

- A markup on phone numbers. The price panel sets it from 0 to 500 percent on top of the
  service's price, and says so when it cannot apply because no own payment account is set
  up yet.
- Own numbers for sale. The operator offers a number of their own to the customers at a
  monthly price, changes that price later or takes the number off sale again.
- The purchase dialog of the customer portal lists numbers that are set up already, the
  operator's own among them, and buys one at once from the balance.
- A customer can close a support request.
- These need API version 1.21.0 at the service.

### Fixed

- Downloading an invoice PDF on the account page no longer fails for an invoice the
  operator issued. The service numbers its own invoices and the operator's independently,
  so the same id can exist twice; the portal now says which list the invoice comes from
  and refuses any other value with `invalid_source`.
- The purchase dialog showed a ready number twice with a dash in between. It now shows the
  number and its place alone.

### Changed

- The typed client was regenerated from API version 1.21.0 (98 operations more than
  1.18.0, none removed).
- Node.js 22.23.4 is the minimum (`engines`, `.nvmrc`), see Security.
- The update commands in the self-hosting and operating guides build with `--pull`, so an
  update also fetches the current Node 22 base image instead of reusing a cached one.
- Dependencies updated, among them Angular 22.2.3 with a single hoisted runtime, NestJS
  12.4, kysely 0.29.8 and mysql2 3.24.6, and in the development tools Vite 8.3.4,
  Playwright 1.65, jsdom 31 and Vitest 5.1.
- The upgrade needs no database migration and no new setting.

### Security

- Node.js 22.23.4 fixes a flaw in the Brotli decoder (CVE-2026-111497) that compressed
  input from outside, such as a request body, can reach. An image built from a cached
  Node 22 base image older than 21 October 2026 still carries it: rebuild with
  `docker compose build --pull`.
- Patched releases of express 5.3.0, body-parser 2.4.0, multer 2.5.0, qs 6.17.1 and
  nodemailer 10.5.0 after new advisories; `npm audit --omit=dev` is clean. In the
  development tools `fast-uri` moved to 3.1.9.

## [0.4.0] - 2026-10-21

### Added

- Permissions for a connected service. Each connection on the integrations page has a
  Permissions button that sets what assistants may do through it: read only, read and
  write, full access, or a custom selection of actions. Each level shows how many actions
  it allows, full access warns that assistants can then delete data, and saving updates
  the assistants that use the connection and says how many were updated. A service
  without permissions says so instead. Needs API version 1.16.0 at the service.
- The tool picker of an assistant marks an action the permissions do not allow, keeps it
  switched off and leaves it out of what it saves, so the service no longer refuses the
  assistant with `tool_not_permitted`.
- The knowledge list marks a source that is still being processed and one that failed,
  and adding a source the service stored but could not process now says so instead of
  reporting success. A whole website read in by the service shows with its own icon.
  Needs API version 1.18.0 at the service; an older one reports no status.
- Readable messages for the errors `conflict`, `invalid_config` and `tool_not_permitted`
  in English, German and French, instead of the generic error.

### Fixed

- Editing a Genesys Cloud connection no longer damages it. The dialog sent back only its
  form fields, all as text, while the service replaces the whole configuration on save:
  the handoff targets, data tables and limits were lost or the save was refused. The
  dialog now sends every stored setting without a form field back as it came, and a
  shown field in the type the service sent. Changing the region or the OAuth client ID
  asks for the client secret again, as the service requires.
- Editing an integration keeps every secret the service stores, not only password fields:
  a webhook URL or token the service sends masked is no longer asked for again. Once a
  destination such as the host or a URL changes, the dialog asks for the secrets again,
  because the service does not carry them over to a new destination. An empty password
  field with nothing stored behind it no longer claims to keep a value. Needs API version
  1.16.0 at the service.
- Connecting a service no longer succeeds with a required field left empty, which listed
  a connection as active that could not work. An edit cannot clear a required field the
  connection has, while one that never had it can still be renamed or switched off.
- The actions dialog of a service with a fixed set of actions says that there is nothing
  to choose, instead of an error and "no actions", and offers no save.
- The stored configuration of an integration passes through the portal unchanged. The
  product name was renamed inside it as well, and the next save wrote the changed value
  back: a webhook address could change, and a portal name with a quote in it made the
  configuration unreadable.
- Answers on `/embed/` no longer name the server software and carry
  `X-Content-Type-Options: nosniff`, like the rest of the portal.

### Changed

- Genesys Cloud is no longer offered for connecting in the portal, because its access
  data are issued only by the service itself. A connection set up there is listed as
  before and can be renamed, switched off, given permissions or deleted here; its edit
  dialog says where it is set up.
- The typed client was regenerated from API version 1.18.0: the integration type
  `genesys_cloud`, knowledge entries with a `status` (`pending`, `ready`, `failed`) and
  the type `crawl`, an entry whose document could not be created stored as `failed`
  instead of `ready`, and deleting an agent also deletes its integration links and
  knowledge. Version 1.16.0 had already brought masked secrets, `destination_changed`,
  `/integrations/{id}/permissions` (GET and PUT) and the `access` and `permitted` fields
  of catalog tools. No path was removed.
- The pipeline checks the formatting with Prettier.

## [0.3.0] - 2026-10-07

### Added

- Chatbots can take spoken conversations in their widget. The editor has a microphone
  switch and, once it is on, a voice picker with the same voices the agents choose from.
  A spoken conversation runs on the voice minutes of the account, not on the chat
  conversations. Needs API version 1.13.0 at the service: an older service ignores the
  two fields and the chatbot stays text only.

### Changed

- The analytics pages (daily series, agent and chatbot statistics) now show live figures.
  Up to API 1.12 the service answered them from aggregate tables that had stopped being
  written, so every account looked idle.
- The typed client was regenerated from API version 1.13.0: a chatbot carries `enableVoice`,
  `voiceId` and `voiceName` (`textOnlyMode` is deprecated), a credit grant answers with the
  new balance, and the satisfaction and evaluation scores in the statistics are null until
  a rating exists.
- The database and application containers now tell automatic image updaters to leave them
  alone (`com.centurylinklabs.watchtower.enable=false`). An updater that swaps the database
  out while it holds live data, or that reaches for a registry image under the name of the
  one built here, does more harm than the update is worth. Upgrade both on purpose, the way
  [docs/self-hosting.md](docs/self-hosting.md) describes.
- Dependencies moved to their current releases: Angular 22.2.1 (from 22.1.7), NestJS 12.1.2
  (from 12.0.3), `@nestjs/throttler` 6.7.1, `pg` 8.23.1, `mysql2` 3.24.5, `nodemailer` 10.0.14,
  `ws` 8.22.0 and `compression` 1.8.2, along with the build and test tooling. The upgrade
  needs no database migration and no new setting.
- `npm run check` also fails when the lock file installs a second Angular runtime, which
  breaks dependency injection in the browser, and `npm run fix:angular-tree` repairs the lock
  file. [CONTRIBUTING.md](CONTRIBUTING.md) describes when that happens.

## [0.2.0] - 2026-09-22

### Added

- A code of conduct, issue and pull request templates, and a dependency bot, so the
  repository reads the way a public one is expected to.
- Self-service sign-up, off by default. With it on, a sign-up form appears on the sign-in
  page and each sign-up opens a customer account at the service and a portal login in one
  step. The form answers the same way whether the address was free, already had an account
  or was refused by the service, so it cannot be used to look accounts up.
- Sign-in links. Whoever wants in types their e-mail address and follows the link that
  arrives: valid for 15 minutes, usable once, and a second factor still applies. The page
  answers the same way whether or not the address has an account here.
- A way in that does not need the mail server, for the operator on the machine itself:
  `docker compose exec app node apps/api/dist/cli/sign-in-link.js you@example.com` prints
  the link the mail would have carried. The browser smoke run uses the same command, so it
  is exercised on every run.
- **Settings, Sign-up** in the admin panel carries the sign-up switch. It cannot be
  switched on while no mail server is configured, because a sign-up depends on mail.
- **Numbers** in the admin panel can remove a number from the inventory. Importing was a
  one-way street until now: a trunk typed in wrong, or one whose contract has ended,
  stayed in the list for good. The button asks first, and the service refuses a number a
  customer still holds, so a working line cannot be dropped by accident. It needs a
  service that carries `DELETE /resellers/phone-numbers/{id}`; against an older one the
  button answers with an error and nothing is removed.
- **Invoices** in the admin panel hands an invoice over as a PDF, from the list and from
  the invoice's own page. Raising one was possible before, handing it over was not. The
  service renders the document and the portal streams the bytes, so reading it needs
  nothing but a portal session. It needs a service that carries
  `GET /resellers/invoices/{id}/pdf`.
- **Settings, Invoice details** carries what goes on those invoices in the operator's own
  name: address, tax numbers, bank details, payment term and footer. It names the
  mandatory fields that are still empty, because while one of them is, the service refuses
  to raise or render an invoice at all.

### Changed

- The two overview pages were rebuilt in one visual language. The customer's overview
  opens with an account strip (plan, status, balance, current period), measures voice
  minutes and chat conversations against the plan's allowance with a meter, draws the
  calls of the last thirty days, and lists the most recent conversations as a table with
  kind, counterpart, duration and status. The operator's overview opens with the
  connection as a strip across the top, keeps one panel per figure, and lists the open
  tickets under their count instead of only counting them.
- The project is called EchoCall White Label Portal. The repository, the container
  image, the npm workspaces (`@echocall/whitelabel-api`, `-web`, `-api-client`) and the
  example database names carry `whitelabel` instead of `light`, because the old name
  said nothing about what the software does. An existing install keeps its data when
  `.env` pins the old names (`COMPOSE_PROJECT_NAME=echocall-light`, `DB_NAME=echocall_light`
  and `DB_USER=light`), because Compose names the volume after the project and the bundled
  database and its user after `DB_NAME` and `DB_USER`, and all three defaults changed with
  the rename.
  [docs/self-hosting.md](docs/self-hosting.md) has the step.
- The generated client carries `hubLoginEnabled` on customer creation, so the field the
  portal already sends is typed rather than passed untyped, and the delete endpoint's
  documented behaviour (it cascades, and refuses a customer who still holds a
  subscription) is in the vendored document.
- English is the primary language. A fresh portal starts in English, the sign-in page and
  every unauthenticated page are English, and a browser that asks for a language the portal
  does not carry is answered in English rather than German. German and French are unchanged
  and still complete; an operator can still make either the default under Settings. New
  strings are written in English first.
- Mail carries the whole way in now, so a portal for more than a handful of people needs an
  SMTP server. Without one the admin panel still shows every invitation and every sign-in
  link instead of mailing it, and the operator passes it on.

### Removed

- Passwords, everywhere: none on the sign-in page, none in the invitation, none in the
  account page, no hash in the database, no forgot and reset routes, no password rules.
  Nothing is left to guess, to reuse or to read out of a backup. Switching a second factor
  off now asks for a current code from the app instead of a password, and an operator sends
  a sign-in link where the user list used to offer a password reset.
- `auth.password_reset` from the audit log. Sending someone a way in is recorded as
  `users.sign_in_link_sent`.

### Fixed

- `npm run typecheck` builds the API client first, so a fresh checkout (and the CI run)
  no longer fails on the client's missing type output.
- The README no longer says that someone at EchoCall has to enable reseller access: an
  account is ready as soon as the card verification is done.
- The browser smoke run starts again. Its harness read a value it never imported, so the
  process died the moment it reported itself ready, and the specs themselves were refused
  by the test runner's loader for reading `import.meta` in a file it compiles to
  CommonJS. Both paths now run on a desktop window and on a phone again.
- `refresh-spec` refuses a download that has fewer paths than the document already in
  `spec/`. A service answering that path from an outdated file used to overwrite the
  vendored document with an older one, which silently dropped endpoints from the generated
  client.
- Collections are read whether the service answers them as a bare array or wrapped in a
  `{ data }` envelope. Which of the two arrives depends on the endpoint and on the release
  the service runs; the portal used to require the envelope, so an operator panel talking
  to an older service showed an empty customer list and an error instead of the customers.
- Deleting a customer who never had a portal login is recorded with the address the
  service had for them. The audit row is all that remains of the customer, and for such a
  customer it used to carry no address at all.

## [0.1.0] - 2026-09-17

The first complete version. It was never tagged, so 0.2.0 is the first tagged release; the
link below points at the commit that carried this version.

### Added

- Repository skeleton with license, formatting rules and the vendor-neutrality and white-label checks.
- Typed API client (`packages/echocall-api`) generated from the published EchoCall OpenAPI document.
- NestJS back end: validated configuration, Kysely database layer with automatic startup
  migrations for PostgreSQL and MariaDB/MySQL, session authentication with CSRF protection
  and rate limiting, first-run setup, audit log.
- Admin panel API and pages: overview with connection status and account counts, user
  management (invite, edit, enable/disable, delete, resend invite, password reset),
  branding settings with live preview, SMTP settings with test mail.
- Customer portal API and pages: profile and password, usage dashboard with minutes,
  conversations, balance and plan of the linked customer account.
- Customer workspace: voice agents and chatbots (create, edit, test, publish), phone
  numbers, conversation history with transcripts and recordings, analytics, knowledge
  base, integrations and webhooks, outbound campaigns, and support requests.
- Allow-listed hub proxy under `/api/hub`: workspace pages reach the documented customer
  endpoints in the context of their own customer account, while reseller, provisioning
  and payment surfaces stay unreachable from the browser.
- Operator panel for the reseller business: customers (created with their portal login in
  one step, balance top-ups and withdrawals, transactions, usage, subscriptions), plans and
  pricing with margin suggestions, subscriptions, add-on sales, invoices, phone number
  import and assignment, support tickets with replies and escalation, revenue and cost
  analytics, and an inventory of the agents customers built.
- Allow-listed operator proxy under `/api/admin/hub`: the admin panel reaches the reseller
  endpoints in the operator's own context, while payment secrets, credit purchases and raw
  customer writes stay unreachable from the browser.
- Service-side operator settings (company data on the invoices you issue, portal logo,
  payment keys as write-only fields) and the service activity log, each on their own tab
  next to the portal settings and the portal audit log.
- Impersonation: an operator can open the portal as one customer and hand the session back,
  with both steps in the audit log; it refuses accounts without a portal login, other
  administrators and logins that are not active yet.
- Notification bell with unread counter, polling, and mark-as-read.
- Billing tab in the account page: plan, balance, invoices and wallet movements, with
  invoice PDFs streamed through the portal so the upstream host never reaches the browser.
- Widget proxy under `/embed`: the chat widget and its assets are served from the
  operator's own domain with a short-lived cache that survives upstream outages.
- Angular front end: standalone zoneless app with Material, runtime branding (name, logo,
  color re-tint), DE/EN/FR translations, lazy route chunks.
- Invite and password reset mails via SMTP with one-time-link fallback.
- Two-factor authentication: TOTP with an encrypted secret, ten single-use recovery codes,
  and an operator path to clear the second factor of an account that lost both.
- Password rules without a network call: at least ten characters, and common choices and
  repeated fragments refused on the server and in the form, in all three languages.
- Sign-ins in the audit log, refused ones with their reason, so an attempt series is
  visible to an operator.
- Container deployment: multi-stage Dockerfile, Docker Compose with PostgreSQL, static
  web serving from the API, `/healthz` and `/readyz` endpoints, strict Content-Security-Policy.
- Browser smoke run (`npm run e2e`): the built portal, a stub of the service and a
  throwaway database, driven through Chromium on a desktop window and on a phone.
- CI (checks, API tests against PostgreSQL and MariaDB, the smoke run, a production
  dependency audit, Docker build) and a release workflow that verifies the tag before it
  publishes the image to GHCR.
- Documentation: README, architecture, configuration, self-hosting, database and operating
  guides, a written security review, security policy, contribution guidelines.

[Unreleased]: https://github.com/ECHOCALL-LLC/echocall-whitelabel/compare/v0.6.0...HEAD
[0.6.0]: https://github.com/ECHOCALL-LLC/echocall-whitelabel/releases/tag/v0.6.0
[0.5.0]: https://github.com/ECHOCALL-LLC/echocall-whitelabel/releases/tag/v0.5.0
[0.4.0]: https://github.com/ECHOCALL-LLC/echocall-whitelabel/releases/tag/v0.4.0
[0.3.0]: https://github.com/ECHOCALL-LLC/echocall-whitelabel/releases/tag/v0.3.0
[0.2.0]: https://github.com/ECHOCALL-LLC/echocall-whitelabel/releases/tag/v0.2.0
[0.1.0]: https://github.com/ECHOCALL-LLC/echocall-whitelabel/tree/c41c033
