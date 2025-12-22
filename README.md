# MPB Orbit - Command OS

**The Monday.com Destroyer**

MPB Orbit is a next-generation internal project management platform built with a Command OS architecture. It combines project management, team communication, workflow automation, and AI assistance in a unified experience featuring the signature **Command Dock** - a persistent bottom-center interface that makes the whole system feel like a weapon.

![Orbit Command OS](https://via.placeholder.com/800x400?text=MPB+Orbit+Command+OS)

## 🚀 What Makes Orbit Different

### Command Dock (Signature Feature)
A persistent, floating dock at the bottom-center of every authenticated screen:
- **Quick Add** - Create tasks instantly with ⌘N
- **Messages** - Team communication channels
- **Mentions Inbox** - Unread mentions and assignments
- **Automations** - Create and manage workflow rules
- **AI Copilot** - Gemini-powered AI assistant
- **Search** - Global search with ⌘K
- **Focus Mode** - My Tasks, Today, Overdue
- **Timer** - Deep work timer
- **Recorder** - Voice notes (coming soon)

### Command Palette & Slash Commands
- **⌘K** opens the global command palette
- **/** opens quick slash commands
- **G then B** - Go to Boards
- **G then M** - Go to My Work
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
│   │   ├── (app)/              # Authenticated pages
│   │   │   ├── my-work/        # My Work dashboard
│   │   │   ├── workspaces/     # Workspace pages
│   │   │   │   ├── [id]/boards/
│   │   │   │   ├── [id]/messages/    # Team chat
│   │   │   │   ├── [id]/dashboard/   # Analytics
│   │   │   │   ├── [id]/automations/ # Rules
│   │   │   │   └── [id]/calendar/    # Timeline
│   │   │   └── notifications/
│   │   ├── api/
│   │   │   ├── ai/copilot/     # Gemini AI endpoint
│   │   │   └── automations/    # Automation endpoints
│   │   └── (auth)/             # Login/signup
│   ├── components/
│   │   ├── orbit/              # Command OS components
│   │   │   ├── CommandDock.tsx
│   │   │   ├── QuickAddDialog.tsx
│   │   │   ├── FocusModePanel.tsx
│   │   │   ├── AICopilotPanel.tsx
│   │   │   └── SlashCommandInput.tsx
│   │   ├── ui/                 # shadcn/ui components
│   │   ├── layout/             # Sidebar, header, etc.
│   │   └── ...                 # Feature components
│   ├── lib/
│   │   ├── automations/        # Automation engine
│   │   ├── actions/            # Server actions
│   │   └── supabase/           # Supabase clients
│   └── types/                  # TypeScript types
├── supabase/
│   └── migrations/             # SQL migrations
└── tests/
```

## Keyboard Shortcuts

| Shortcut | Action |
|----------|--------|
| ⌘K | Open Command Palette |
| / | Open Slash Commands |
| ⌥⌘K | Open AI Copilot |
| G then B | Go to Boards |
| G then M | Go to My Work |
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
