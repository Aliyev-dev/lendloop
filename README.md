# LendLoop

Borrow what you need. Lend what you don't.

LendLoop is a small tool library for neighbours. People list tools, ask to
borrow them for a date range, and approve or decline requests. n8n sends the
notifications and the overdue reminders.

**Live demo:** https://lendloop-delta-eight.vercel.app

The demo uses Clerk development keys, so the sign-in page says "Development
mode". Notifications are mock messages in the n8n log, and they are sent only
while my local n8n and its tunnel are running.

![LendLoop home page](docs/home.png)

It also has an [MCP connector](#ai-connector-mcp), so an AI assistant such as
Claude or ChatGPT can search tools and send borrow requests for a signed-in user.

**Stack:** Next.js 16 (App Router), TypeScript, Clerk, Convex, n8n, Tailwind CSS.

## Architecture

```
Browser (Next.js + Clerk)
   |  Clerk JWT
   v
Convex (queries, mutations) -- signed POST on status change --> n8n "Request notification"
   ^                                                              |  mock log
   |-- signed GET  /n8n/overdue-loans ---- n8n "Overdue reminders" (daily, 09:00)
   |-- signed POST /n8n/reminders -------- n8n "Overdue reminders"
   |-- signed POST /n8n/workflow-errors -- n8n "Error handler"
   |
   |-- signed POST /mcp-bridge -- Next.js /mcp <-- OAuth token -- Claude, ChatGPT
```

- **Next.js** is only the UI. It holds no business rules.
- **Clerk** says who the user is. **Convex** decides what they may do.
- **Convex** stores the data and runs every rule and permission check.
- **n8n** sends messages and reports the result back.

| Path | What is in it |
| --- | --- |
| `convex/lib/auth.ts` | `requireUser` and `requireAdmin` |
| `convex/tools.ts`, `convex/loans.ts`, `convex/users.ts` | Public functions |
| `convex/notifications.ts` | Convex to n8n, with retries |
| `convex/http.ts`, `convex/automation.ts` | n8n to Convex |
| `convex/mcp.ts` | What the AI connector may do |
| `app/mcp/route.ts`, `lib/mcp*.ts` | The MCP server and its call to Convex |
| `convex/lib/signing.ts` | HMAC sign and verify |
| `n8n/workflows/` | The three exported workflows |
| `n8n/webhook-gate.mjs` | Lets only the webhook through the public tunnel |
| `app/`, `components/` | Pages and UI |
| `tests/` | Permission, loan, signature and retry tests |

## Local setup

You need Node.js 22 or newer, Docker, and a Clerk account.

**1. Install and start Convex**

```bash
npm install
npx convex dev
```

Keep this running and use a second terminal for the next steps. It creates
`.env.local` and pushes the functions. The first push stops and asks for
`CLERK_JWT_ISSUER_DOMAIN`, which you set in step 2.

**2. Connect Clerk**

In the Clerk dashboard, create an application and
[activate the Convex integration](https://dashboard.clerk.com/apps/setup/convex).

Then open **Sessions** and add `name` and `email` under **Claims**. Without
them, sign-in works but the dashboard says "Your account needs an email
address". Keep the `aud` line:

```json
{
  "aud": "convex",
  "name": "{{user.full_name}}",
  "email": "{{user.primary_email_address}}"
}
```

Give Convex the Frontend API URL that Clerk shows:

```bash
npx convex env set CLERK_JWT_ISSUER_DOMAIN https://YOUR-APP.clerk.accounts.dev
```

Add the two Clerk API keys to `.env.local`. See `.env.example`.

**3. Start the app**

```bash
npm run dev
```

Open http://localhost:3000 and sign in once, so your user row exists. Then make
yourself the admin. There is no button for this on purpose:

```bash
npx convex run users:setRole '{"email":"you@example.com","role":"admin"}'
```

**4. Start n8n**

```bash
cp n8n/.env.example n8n/.env
openssl rand -hex 32
```

Put the generated value in `n8n/.env` as `LENDLOOP_WEBHOOK_SECRET`, fill in
`CONVEX_SITE_URL`, and give Convex the same secret:

```bash
npx convex env set N8N_WEBHOOK_SECRET THE_SAME_VALUE
cd n8n
docker compose up -d
```

**5. Import and publish the workflows** (still in `n8n/`)

```bash
docker compose exec n8n n8n import:workflow --separate --input=/workflows
docker compose exec n8n n8n publish:workflow --id=lendloopErrors01
docker compose exec n8n n8n publish:workflow --id=lendloopRequest1
docker compose exec n8n n8n publish:workflow --id=lendloopOverdue1
docker compose restart
```

Importing this way keeps the workflow ids, so the error workflow is already
linked. If you use **Import from file** in the n8n UI instead, n8n may assign
new ids. Then open the settings of the other two workflows and select
"LendLoop: Error handler" as the error workflow.

**6. Let Convex reach n8n**

A cloud Convex deployment cannot call `localhost`, so it needs a tunnel. Do not
point the tunnel at n8n itself, because that would put the n8n login page on the
internet. Start the gate in the project root. It forwards only
`POST /webhook/lendloop-request` and answers 404 to everything else:

```bash
node n8n/webhook-gate.mjs
```

In another terminal, open the tunnel to the gate:

```bash
cloudflared tunnel --url http://localhost:5679
```

Keep both running. Then, in the project root:

```bash
npx convex env set N8N_REQUEST_WEBHOOK_URL https://YOUR-TUNNEL/webhook/lendloop-request
```

Set `PUBLIC_N8N_URL` in `n8n/.env` to the tunnel address too, and run
`docker compose up -d` in `n8n/` again. This kind of tunnel gets a new address
each time it starts, so update both values after a restart.

If Convex runs locally, no tunnel is needed. Use
`http://localhost:5678/webhook/lendloop-request` here and
`http://host.docker.internal:3211` as `CONVEX_SITE_URL`.

**Try the overdue reminder:** approve a loan, change its `endDate` to yesterday
in the Convex dashboard, and run "LendLoop: Overdue reminders" from the n8n
editor. The mock message appears in `docker compose logs n8n` (run it in `n8n/`), and the loan card
shows "Reminder sent just now".

To stop n8n, run `docker compose stop` in `n8n/`.

## AI connector (MCP)

`/mcp` is a [Model Context Protocol](https://modelcontextprotocol.io) server.
The user signs in with Clerk OAuth, and the assistant gets three tools:

| Tool | What it does |
| --- | --- |
| `search_tools` | Finds tools by words, category and availability |
| `request_tool` | Asks the owner to lend a tool for a date range |
| `my_requests` | Lists the user's own requests and their status |

Approving, editing and admin work are left out on purpose. The owner still
decides on the website.

1. The assistant calls `/mcp` and gets a 401 that points to Clerk.
2. The user signs in and approves access. Clerk issues a token for this URL only.
3. Next.js verifies the token and reads the user id from it.
4. Next.js sends the action to Convex, signed with `MCP_BRIDGE_SECRET`.
5. Convex checks the signature, finds the user and applies the same rules as the
   website. The code is shared, so the two cannot drift apart.

The OAuth token never reaches Convex. If Convex accepted it directly, an
assistant could call every function the user can, including `approve`.

**Set it up**

```bash
openssl rand -hex 32
npx convex env set MCP_BRIDGE_SECRET THE_VALUE
```

Add the same `MCP_BRIDGE_SECRET` to `.env.local`, together with
`MCP_RESOURCE_URL=http://localhost:3000/mcp`. Then add that URL in the Clerk
dashboard under **Agents > MCP servers**. Every user must sign in on the website
once before connecting, because that creates their LendLoop account.

## Deployment

The demo runs on Vercel with a Convex production deployment. Vercel builds
`main` with this command, which builds the app against that deployment and then
pushes the Convex functions:

```bash
npx convex deploy --cmd 'npm run build'
```

Vercel needs `CONVEX_DEPLOY_KEY`, the two Clerk keys, `MCP_RESOURCE_URL` and
`MCP_BRIDGE_SECRET`. The build stops if `MCP_RESOURCE_URL` is missing. The variables marked
"Convex" below are set on the production deployment with
`npx convex env set --prod`.

## Environment variables

| Name | Where | Purpose |
| --- | --- | --- |
| `CONVEX_DEPLOYMENT`, `NEXT_PUBLIC_CONVEX_URL` | `.env.local` | Written by `npx convex dev` |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | `.env.local`, Vercel | Clerk in the browser |
| `CLERK_SECRET_KEY` | `.env.local`, Vercel | Clerk on the server |
| `CONVEX_DEPLOY_KEY` | Vercel | Lets the build push to Convex production |
| `CLERK_JWT_ISSUER_DOMAIN` | Convex | Whose tokens Convex accepts |
| `MCP_RESOURCE_URL` | `.env.local`, Vercel | Exact public URL of `/mcp`; tokens must be issued for it |
| `MCP_BRIDGE_SECRET` | `.env.local`, Vercel, Convex | Signs calls from `/mcp` to Convex |
| `N8N_REQUEST_WEBHOOK_URL` | Convex | The n8n notification webhook |
| `N8N_WEBHOOK_SECRET` | Convex | Shared HMAC secret |
| `LENDLOOP_WEBHOOK_SECRET` | `n8n/.env` | The same secret, on the n8n side |
| `CONVEX_SITE_URL` | `n8n/.env` | Convex HTTP address (`.convex.site`) |
| `PUBLIC_N8N_URL` | `n8n/.env` | Public address of n8n |

## Security

- **Permissions live in Convex.** Every public function starts with
  `requireUser` or `requireAdmin`. The exceptions are `tools.listPublic`,
  `users.me` (returns null when signed out) and `users.store` (reads the
  verified token itself). Hiding the Admin tab is only cosmetic.
- **The client never sends a role.** Roles are stored in Convex and changed by
  an internal function that browsers cannot call.
- **Ids cannot be probed.** "Missing" and "not yours" return the same error.
- **The AI connector can do three things only.** It has its own secret, so n8n
  cannot act as a user.
- **Webhooks are signed in both directions** with HMAC-SHA256 over
  `timestamp + "." + rawBody`. The raw body is signed because parsing and
  re-serialising JSON can change its bytes. Requests older than 5 minutes are
  rejected, and signatures are compared in constant time.
- **Rejections say only "unauthorized".** The reason goes to the server log. If
  the secret is missing, Convex rejects everything.
- **The n8n editor is not public.** The tunnel ends at a small gate that forwards
  only the signed webhook.
- **Secrets stay in environment variables.** The workflow files contain only
  `$env` expressions.
- **Input is validated on the server**, including HTTP bodies from n8n.
- **Security headers** are set in `next.config.ts`.

## Data minimization

- Visitors who are not signed in get tool names and categories, nothing else.
- Signed-in users see each other's names, never emails. Admins do see emails.
- The notification payload holds the tool, the dates, the other person's name,
  and the recipient's name and email. No user ids and no description.
- The overdue endpoint returns only what a reminder needs.
- The mock log masks email addresses, and n8n deletes execution data after 7 days.

## Reliability

Each logical event has one fixed key, and the key is checked in the same Convex
transaction that writes. Convex retries conflicting transactions, so two
parallel requests cannot both insert.

| Event | Key | On a repeat |
| --- | --- | --- |
| Notification | `notify:<loanId>:<status>` | No second event is created; n8n skips ids it already sent |
| Reminder | `reminder:<loanId>:<date>` | `sent` is final; `failed` can be updated |
| Workflow error | n8n execution id | Ignored |

- **Convex to n8n:** 4 attempts, waiting 30 seconds, 2 minutes and 10 minutes.
  After that the event is marked failed on the loan card.
- **n8n to Convex:** 3 attempts, 5 seconds apart.
- **Failed runs** go to the error workflow, which logs them and reports them to
  the Admin page. If Convex itself is down, the failure is still in the n8n
  execution list and logs.
- n8n answers 200 only after the message was sent, so a failed send is retried.

**Known limit:** delivery is "at least once". If n8n stops between sending a
message and saving its id, that message can be sent twice.

## Decisions the brief left open

- **The lender marks a loan returned**, because they get the tool back.
- **A request and its loan are one row** with a status, not two tables.
- **"Overdue" is computed**, not stored, so no job can forget to update it.
- **An overdue tool blocks new bookings** through today, because it is still out.
- **Dates are calendar days in UTC.** In Baku the date changes at 04:00.
- **An admin can delete a tool that is on loan**, for moderation. The loan keeps
  the tool's name, so it can still be marked returned.
- **Lists show the newest 200 rows.** There is no pagination yet.

## What I would change for production

- Rate limits on borrow requests, and pagination.
- Separate secrets for each direction, the request path inside the signature,
  and support for two active secrets so they can be rotated.
- A real email provider with SPF and DKIM, and an opt-out.
- n8n on its own server with a fixed address, Postgres and external task runners,
  instead of a laptop and a temporary tunnel.
- A Content-Security-Policy adjusted for Clerk.
- Dates in each user's time zone.
- An audit log for admin actions, and a retention period for old loans.
- Browser tests with Playwright.

## Checks

```bash
npm test
npm run typecheck
npm run lint
npm run build
```
