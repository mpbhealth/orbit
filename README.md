# MPB Orbit - Command OS

**The Monday.com Destroyer** | **Starship Work Command Station**

MPB Orbit is a next-generation internal project management platform built with a Command OS architecture. It combines project management, team communication, workflow automation, and AI assistance in a unified experience featuring the signature **Command Dock** - a persistent bottom-center interface that makes the whole system feel like a weapon.

![Orbit Command OS](https://via.placeholder.com/800x400?text=MPB+Orbit+Command+OS)

## 🚀 What Makes Orbit Different

### Orbit Universe Layer (NEW)
The "start-your-day OS" experience for every MPB Health user:

#### Personal Station
- **Role-Based Onboarding** - Choose from 5 role templates: Concierge, Sales, Accounting, IT, Leadership
- **Customizable Widget Grid** - Drag-and-drop widgets with edit mode
- **Mission Briefing** - Today's tasks, overdue items, mentions at a glance
- **Shift Tracking** - Optional "Start Shift" / "End Shift" session logging

#### Galaxy Quicklinks
- **Organized Link Galaxies** - Group links into themed galaxies (e.g., "IT Tools", "Sales Resources")
- **Planet Tiles** - Beautiful link cards with emojis, favicons, and visit tracking
- **Pin to Station** - Pin favorite links to your Station widget
- **Warp Navigation** - Access from Command Dock or ⌘K

#### Command Dock (Enhanced)
A persistent, floating dock at the bottom-center of every authenticated screen:
- **Station** - Go to your personal command station (G then S)
- **Quick Add** - Create tasks instantly with ⌘N
- **Quicklinks** - Access pinned links instantly (G then Q)
- **Messages** - Team communication channels
- **Mentions Inbox** - Unread mentions and assignments
- **My Work** - Personal task dashboard (G then W)
- **Automations** - Create and manage workflow rules
- **AI Copilot** - Gemini-powered AI assistant
- **Search** - Global search with ⌘K
- **Focus Mode** - My Tasks, Today, Overdue

### Command Palette & Slash Commands
- **⌘K** opens the global command palette (now with quicklink search!)
- **/** opens quick slash commands
- **G then S** - Go to Station
- **G then Q** - Go to Quicklinks
- **G then B** - Go to Boards
- **G then W** - Go to My Work
- **G then D** - Go to Dashboard

## Features

### ✅ Phase 1: Core PM Features
- Multi-workspace support with role-based access
- Customizable boards with 8 column types
- Table, Kanban, and Calendar views
- Real-time collaboration
- Comments, @mentions, attachments
- Activity logging

### ✅ Phase 2: Command OS Foundation
- **Command Dock** - Bottom-center floating dock
- **Command Palette** - Global search and actions
- **My Work** - Personal task dashboard
- **Focus Mode** - Today, Overdue, Mentioned

### ✅ Phase 3: Team Communication
- **Workspace Channels** - Public/private channels
- **Board Discussions** - Auto-created per board
- **Item Threads** - Comments upgraded to threads
- **Real-time Presence** - See who's online and where

### ✅ Phase 4: Automations
- **Trigger Library** - Status change, due date, item created, mentions
- **Action Library** - Assign, notify, move, set column, post message
- **Automation Builder** - Visual rule builder
- **Run History** - Full audit trail with replays
- **Cron Jobs** - Due soon/overdue escalations

### ✅ Phase 5: AI Copilot
- **Summarize Thread** - Condense item discussions
- **Daily Digest** - Board/workspace activity summary
- **Generate Tasks** - Extract tasks from text
- **Risk Radar** - Identify blockers and overdue clusters
- **Automation from English** - Describe rules in plain language
- **Rewrite / Reply** - Professional response generation

### ✅ Phase 6: Views & Dashboards
- **Dashboard** - Workspace analytics with charts
- **Timeline/Gantt** - Visual project timeline
- **Workload View** - Team capacity by assignee
- **Calendar** - Month/week/timeline views

### ✅ Phase 7: Orbit Universe Layer
- **Personal Stations** - Customizable landing page per user per workspace
- **Station Widgets** - 11 widget types (Mission Briefing, My Work, Mentions, Queue, KPI, Quicklinks, Board List, Calendar Preview, Recent Activity, Team Workload, Integration Signals)
- **Galaxy Quicklinks** - Organized link collections with planet tiles
- **Role Templates** - 5 pre-configured templates (Concierge, Sales, Accounting, IT, Leadership)
- **Session Tracking** - Optional shift start/end logging
- **Enhanced Command Dock** - Station and Quicklinks integration
- **Enhanced Command Palette** - Quicklink search and navigation shortcuts

### ✅ Phase 8: Orbit Connect - MPB Systems Tie-In
- **Tool Registry** - Admin-managed catalog of MPB tools per workspace
- **Role Toolpacks** - Pre-seeded galaxies/quicklinks per role (Sales, Concierge, Support, Accounting, IT, Leadership)
- **Integration Framework** - Connect MPB systems for live signals
- **Signals Pull** - Periodic fetching of counts/metrics from external APIs
- **Webhooks Push** - Real-time event ingestion with HMAC validation
- **Signal Cache** - Fast-expiring cache for dashboard badges
- **Queues Panel** - Live view of signals in the Command Dock
- **Admin UIs** - Tools Registry and Integrations management pages
- **Webhook Audit Trail** - Full logging of incoming webhooks

## Tech Stack

- **Frontend**: Next.js 14 (App Router), React 18, TypeScript
- **Styling**: Tailwind CSS, shadcn/ui, Framer Motion
- **Backend**: Supabase (Auth, PostgreSQL, Realtime, Storage)
- **Charts**: Recharts
- **AI**: Google Gemini API
- **Drag & Drop**: @dnd-kit

## Quick Start

### 1. Clone and Install

```bash
git clone https://github.com/mpbhealth/orbit.git
cd orbit
npm install
```

### 2. Environment Setup

Create `.env.local`:

```bash
# Supabase
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key

# App
NEXT_PUBLIC_APP_URL=http://localhost:3000
NEXT_PUBLIC_APP_NAME="MPB Orbit"

# AI (optional - enables AI Copilot)
GOOGLE_GEMINI_API_KEY=your-gemini-api-key
GEMINI_MODEL=gemini-pro

# Cron (for scheduled automations)
CRON_SECRET=your-cron-secret

# ==========================================
# Orbit Connect - Integration Webhooks
# ==========================================
# These are HMAC shared secrets for validating incoming webhooks.
# Generate with: openssl rand -hex 32
# Configured per-integration in Admin > Integrations UI.

# ORBIT_WEBHOOK_HMAC_SUPPORT=your-shared-secret-for-support-system
# ORBIT_WEBHOOK_HMAC_LEADS=your-shared-secret-for-leads-system
# ORBIT_WEBHOOK_HMAC_CONCIERGE=your-shared-secret-for-concierge-queue
# ORBIT_WEBHOOK_HMAC_ACCOUNTING=your-shared-secret-for-accounting-system
# ORBIT_WEBHOOK_HMAC_IT=your-shared-secret-for-it-monitoring
```

### 3. Database Setup

Run migrations in order:
```bash
supabase db push
# Or manually run SQL files in Supabase Dashboard
```

Key migrations:
- `00001_initial_schema.sql` - Core tables
- `00002_rls_policies.sql` - Security policies
- `00008_phase2_automations.sql` - Automation rules
- `00012_orbit_command_os.sql` - Channels, messages, presence, AI
- `00014_orbit_universe_layer.sql` - Stations, Quicklinks, Role Templates
- `00015_orbit_connect.sql` - Tools Registry, Integrations, Signals, Webhooks

### 4. Run Development Server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000)

## Project Structure

```
orbit/
├── src/
│   ├── app/
│   │   ├── (app)/                    # Authenticated pages
│   │   │   ├── my-work/              # My Work dashboard
│   │   │   ├── workspaces/           # Workspace pages
│   │   │   │   ├── [id]/station/     # Personal Station (landing)
│   │   │   │   ├── [id]/quicklinks/  # Galaxy Quicklinks
│   │   │   │   ├── [id]/onboarding/  # Role template selection
│   │   │   │   ├── [id]/boards/
│   │   │   │   ├── [id]/messages/    # Team chat
│   │   │   │   ├── [id]/dashboard/   # Analytics
│   │   │   │   ├── [id]/automations/ # Rules
│   │   │   │   └── [id]/calendar/    # Timeline
│   │   │   └── notifications/
│   │   ├── api/
│   │   │   ├── ai/copilot/           # Gemini AI endpoint
│   │   │   ├── automations/          # Automation endpoints
│   │   │   ├── icon/                 # Favicon fetch API
│   │   │   └── search/               # Global search API
│   │   └── (auth)/                   # Login/signup
│   ├── components/
│   │   ├── orbit/                    # Command OS components
│   │   │   ├── CommandDock.tsx
│   │   │   ├── QuickAddDialog.tsx
│   │   │   ├── FocusModePanel.tsx
│   │   │   ├── AICopilotPanel.tsx
│   │   │   ├── SlashCommandInput.tsx
│   │   │   └── QuicklinksPanel.tsx
│   │   ├── station/                  # Station components
│   │   │   └── widgets/              # 11 station widget types
│   │   ├── ui/                       # shadcn/ui components
│   │   ├── layout/                   # Sidebar, header, etc.
│   │   └── ...                       # Feature components
│   ├── lib/
│   │   ├── automations/              # Automation engine
│   │   ├── actions/                  # Server actions
│   │   │   ├── station.ts            # Station CRUD
│   │   │   ├── quicklinks.ts         # Quicklinks CRUD
│   │   │   └── dock.ts               # Dock preferences
│   │   └── supabase/                 # Supabase clients
│   └── types/                        # TypeScript types
├── supabase/
│   └── migrations/                   # SQL migrations
└── tests/
```

## Keyboard Shortcuts

| Shortcut | Action |
|----------|--------|
| ⌘K | Open Command Palette |
| / | Open Slash Commands |
| ⌥⌘K | Open AI Copilot |
| G then S | Go to Station |
| G then Q | Go to Quicklinks |
| G then B | Go to Boards |
| G then W | Go to My Work |
| G then D | Go to Dashboard |
| G then A | Go to Automations |
| Esc | Close panels |

## API Endpoints

### AI Copilot
```
POST /api/ai/copilot
{
  "action": "summarize" | "daily-digest" | "generate-tasks" | "risk-radar" | "automation-from-english" | "rewrite",
  "prompt": "Your input text",
  "workspaceId": "uuid"
}
```

### Automations
```
POST /api/automations/evaluate
{
  "event": "status_change" | "item_created" | ...,
  "workspaceId": "uuid",
  "itemId": "uuid",
  "oldValue": "...",
  "newValue": "..."
}

POST /api/automations/cron
Authorization: Bearer ${CRON_SECRET}
{
  "type": "due_approaching" | "overdue_escalation" | "all"
}
```

### Search
```
GET /api/search?q=query&workspace_id=uuid
Returns: { results: [...] }
```

### Favicon Fetch
```
GET /api/icon?url=https://example.com
Returns: { favicon_url: "..." }
```

### Orbit Connect - Signals
```
# Get cached signals for a workspace
GET /api/orbit/signals/pull?workspaceId=uuid
Returns: { signals: [...], count: N, fetched_at: "..." }

# Manually trigger signal pull (admin only)
POST /api/orbit/signals/pull
{
  "workspaceId": "uuid",
  "integrationKey": "support" | "leads" | "concierge" | "accounting" | "it"
}
Returns: { success: true, signals: [...], refreshed_at: "..." }
```

### Orbit Connect - Webhooks
```
# Receive events from external systems
POST /api/orbit/webhooks/[integrationKey]?workspace=uuid
Headers:
  X-Workspace-Id: uuid (or use ?workspace= query param)
  X-Orbit-Signature: sha256=<hmac-signature>
  Content-Type: application/json

Body:
{
  "event_type": "ticket.created" | "lead.assigned" | "incident.opened" | ...,
  "signals": [
    { "key": "tickets_open", "value": 12, "label": "Open Tickets" }
  ],
  "counts": {
    "tickets_open": 12,
    "tickets_sla_risk": 3
  }
}

Returns: { success: true, event_id: "uuid" }
```

## Deployment

### Vercel (Recommended)

1. Connect your GitHub repo
2. Add environment variables
3. Deploy

### Cron Jobs (Vercel)

Add to `vercel.json`:
```json
{
  "crons": [
    {
      "path": "/api/automations/cron",
      "schedule": "0 9 * * *"
    }
  ]
}
```

## Security

- **Strict RLS**: All database access gated by workspace membership
- **No user_metadata**: Uses auth.uid() and membership tables
- **Service role protection**: Never exposed to client
- **AI guardrails**: User confirmation required for writes
- **Audit trail**: All AI runs logged with prompt/output

## ARYX Accounts sign-in

ARYX Accounts' hub mints a single-use, 90-second ticket and lands on
`/sso/callback#ticket=…`, which forwards to `/auth/sso`. Orbit redeems the
ticket through Accounts' **public** `redeem-sso-ticket` edge function
(`POST {ticket, app_slug: "orbit"}`) with the Accounts **publishable** key.
Orbit holds **no** ARYX Accounts service-role key and never calls
`redeem_sso_ticket` directly. Code: `src/lib/accounts/` (`redeem.ts`,
`link-policy.ts`, `sso-sign-in.ts`, `activate.ts`, `request-guard.ts`).

`/auth/sso` refuses a request the browser marks as coming from another site
(`Sec-Fetch-Site` other than `same-origin`/`none`) and rate-limits each client
IP (30 a minute, per server instance) before anything is redeemed. A refused
sign-in never signs the browser out of an existing Orbit session.

### Environment (Vercel → Project → Settings → Environment Variables)

| variable | value |
|---|---|
| `ACCOUNTS_SUPABASE_URL` | `https://nubejeaijuivdhggewkl.supabase.co` (unchanged) |
| `ACCOUNTS_ANON_KEY` | **add**: Accounts `sb_publishable_…` (or legacy anon JWT). A secret or service-role key is refused. |
| `ACCOUNTS_SERVICE_ROLE_KEY` | **delete** from Production, Preview and Development. Nothing reads it; startup validation warns while it is still set. It was deployed here, so plan a rotation in ARYX Accounts once every other holder (hub, AdvisorIQ) is updated. |

### Rollout order

1. **Accounts first.** Deploy Accounts' hardened `redeem-sso-ticket` (aryx-web
   `fix/accounts-functions-hardening`): it returns `email_verified` and refuses
   banned users. Until it is live Orbit runs in compat mode (below), where only
   sign-ins already linked in `app_metadata` work, and before this release
   nobody has such a link except by an operator: every other Accounts sign-in
   into Orbit is refused until the function is live.
2. **Check Orbit's own email confirmation.** Orbit's Supabase Auth must have
   "Confirm email" on, or `email_confirmed_at` on a self-registered Orbit
   account proves nothing. Check: `GET <orbit supabase url>/auth/v1/settings`
   with the anon key returns `"mailer_autoconfirm": false`. (Even if it is on, a
   new auto-link resets the account's Orbit password and revokes its other
   sessions, so whoever registered the address first keeps nothing.)
3. **Run the readiness query** below and link or warn the people it lists.
4. **Apply migration `20261002120000_workspace_accounts_org_guard.sql`** to
   Orbit's database (it only adds a trigger; re-runnable; rollback in its
   header). The app works with or without it; without it a workspace owner can
   still point `accounts_org_id` at any ARYX org through the REST API.
5. Add `ACCOUNTS_ANON_KEY` → deploy Orbit → confirm an Accounts sign-in works
   (an `auth.sso_login` row appears in `audit_logs`) → delete
   `ACCOUNTS_SERVICE_ROLE_KEY` → redeploy.

### Who signs in as whom

The Accounts subject is bound to an Orbit user in `app_metadata.accounts_sub`
(service-role writable only). `user_metadata` is never used to link: anyone can
set it at sign-up. A sign-in:

- uses the Orbit user bound to that subject, if there is one (refused if that
  user is banned or deleted);
- otherwise links an existing Orbit account **only** when Accounts reports the
  email verified, exactly one Orbit account has that exact email
  (case-insensitive ASCII, no wildcards, non-ASCII never), that account
  confirmed its own email, and it is not a super admin or a workspace
  owner/admin, is not banned, has no deactivated membership, is not bound to
  another Accounts login, and has no membership **or board-guest access** in a
  workspace outside the ticket's Accounts org. The link resets the account's
  Orbit password (nobody knows the new one; the person keeps signing in through
  Accounts, or resets it by email) and revokes every other session;
- creates a new Orbit user when no account has the (verified, ASCII) email;
- otherwise refuses with `operator_link_required`.

Compat mode (an Accounts response without `email_verified`): existing links
keep working; no account is linked and no user is created
(`/login?error=sso_upgrade_pending`). An explicitly unverified email never
creates or links anything. Sign-in never re-activates a deactivated membership
and never changes an existing member's role. Every sign-in and every refusal
that reached an Accounts identity is written to `audit_logs`
(`auth.sso_login` / `auth.sso_refused`, keyed by the Accounts subject);
tickets that never redeemed are logged to the server log only. The browser only
sees a fixed `/login?error=` code.

### Before rollout: who will need an operator link

Read-only, ids and reasons only (no emails). It lists every not-yet-linked
Orbit account an Accounts sign-in will not auto-link whatever org it comes
from, plus every account Orbit's old SSO may have created
(`legacy_sso_hint`):

```sql
select * from (
  select u.id,
         u.created_at,
         nullif(u.raw_user_meta_data->>'accounts_sub', '') is not null as legacy_sso_hint,
         coalesce(u.encrypted_password, '') <> '' as has_password,
         u.email_confirmed_at is null as email_unconfirmed,
         exists (select 1 from public.profiles p where p.id = u.id and p.is_super_admin) as super_admin,
         exists (select 1 from public.workspace_memberships m
                  where m.user_id = u.id and m.role in ('owner', 'admin')) as owner_or_admin,
         exists (select 1 from public.workspace_memberships m
                  where m.user_id = u.id and m.status = 'inactive') as deactivated_membership,
         exists (select 1 from public.workspace_memberships m
                   join public.workspaces w on w.id = m.workspace_id
                  where m.user_id = u.id and w.accounts_org_id is null) as in_unlinked_workspace,
         exists (select 1 from public.board_guests g
                   left join public.boards b on b.id = g.board_id
                   left join public.workspaces w on w.id = b.workspace_id
                  where g.user_id = u.id and w.accounts_org_id is null) as guest_in_unlinked_workspace,
         (select count(distinct w.accounts_org_id)
            from (select m.workspace_id from public.workspace_memberships m where m.user_id = u.id
                  union
                  select b.workspace_id from public.board_guests g
                    join public.boards b on b.id = g.board_id
                   where g.user_id = u.id) x
            join public.workspaces w on w.id = x.workspace_id) > 1 as in_several_orgs
    from auth.users u
   where nullif(u.raw_app_meta_data->>'accounts_sub', '') is null
     and u.deleted_at is null
) r
 where legacy_sso_hint or email_unconfirmed or super_admin or owner_or_admin
    or deactivated_membership or in_unlinked_workspace
    or guest_in_unlinked_workspace or in_several_orgs
 order by id;
```

Linking each workspace to its Accounts org (Settings → General) first shrinks
`in_unlinked_workspace`. Those people can still sign in with their Orbit
password.

**Operator link** (Orbit SQL editor), one reviewed person at a time. First
confirm in **Accounts** that the Accounts user id belongs to this person and
has the same email as the Orbit account; never take the id from
`user_metadata` alone (anyone can write it):

```sql
update auth.users
   set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb)
       || jsonb_build_object('accounts_sub', '<accounts user id>',
                             'accounts_link_method', 'operator')
 where id = '<orbit user id>'
   and nullif(raw_app_meta_data->>'accounts_sub', '') is null;
```

**Accounts Orbit's old SSO created** (before this release it put
`accounts_sub` in `user_metadata`). Non-elevated ones auto-link on their next
sign-in if they pass the checks above. For the rest, review this list and
operator-link each row after the Accounts check above. An account with a
password, an unconfirmed email or a recent `created_at` was not made by the old
SSO (which created confirmed, password-less users) and must not be linked from
this list:

```sql
select u.id, u.created_at, u.raw_user_meta_data->>'accounts_sub' as claimed_accounts_sub
  from auth.users u
 where nullif(u.raw_app_meta_data->>'accounts_sub', '') is null
   and nullif(u.raw_user_meta_data->>'accounts_sub', '') is not null
   and coalesce(u.encrypted_password, '') = ''
   and u.email_confirmed_at is not null
   and u.created_at < '<the date this release reached production>'
 order by u.created_at;
```

### Invitations and the workspace's Accounts org

Without an Accounts key, Orbit can no longer list Accounts orgs, grant
licences, or write Accounts invitations:

- A workspace **owner** links the workspace (Settings → General) to the
  Accounts org they opened Orbit from **within the last hour**, as an owner or
  admin of that org. The write uses Orbit's service role after those checks;
  migration `20261002120000` stops user sessions writing `accounts_org_id`
  directly. Orbit access for that org is granted in ARYX Accounts.
- An Orbit invite is an Orbit-only pending invitation. It becomes a membership
  when that person opens Orbit from ARYX Accounts with the same, verified email
  and the workspace's org. Someone not yet in the org must also be invited there
  in ARYX Accounts with Orbit access.
- Revoking an older invite that also created an Accounts invitation shows a
  reminder to revoke it in Accounts too.

### Known limits

- Login CSRF through `/sso/callback#ticket=<attacker's ticket>` (signing a
  victim in as the attacker) predates this change; closing it needs a
  state value Orbit sends to Accounts and checks on return.
- The ticket travels in the `/auth/sso?ticket=` query string; it is
  single-use and expires in 90 seconds.
- Each sign-in pages through all Orbit auth users (GoTrue has no email filter).

## License

Proprietary - MPB Health © 2024. All rights reserved.

---

**MPB Orbit Command OS** - The Monday.com Destroyer 🚀
