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

## License

Proprietary - MPB Health © 2024. All rights reserved.

---

**MPB Orbit Command OS** - The Monday.com Destroyer 🚀
