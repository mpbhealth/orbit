# MPB Orbit

**Internal Project Command for MPB Health**

MPB Orbit is a secure, Monday.com-style internal project management application built with Next.js 14, TypeScript, and Supabase. It provides boards, real-time collaboration, and workflow automation for MPB Health teams.

## Features

### Phase 1 (MVP - Fully Implemented)

- **Authentication & Roles**
  - Supabase Auth with email/password
  - Profile management
  - Workspace-based permissions (Owner, Admin, Member, Viewer)

- **Multi-Workspace Support**
  - Users can belong to multiple workspaces
  - Workspace switcher with role badges
  - Workspace-level settings

- **Boards & Items**
  - Create/edit/delete boards
  - Board groups (like "To Do", "In Progress", "Done")
  - Customizable columns with 8 types:
    - Text, Number, Status, Date, Person, Checkbox, Tags, Link
  - Inline cell editing in table view

- **Views**
  - **Table View**: Spreadsheet-like interface with inline editing
  - **Kanban View**: Drag-and-drop between status columns
  - **Calendar View**: Month/week view driven by due dates

- **Collaboration**
  - Item comments with @mentions
  - File attachments via Supabase Storage
  - Activity log tracking changes
  - Real-time updates via Supabase Realtime

- **Notifications**
  - In-app notification inbox
  - Notification types: mention, assignment, status change, due soon, comment
  - Real-time notification bell with unread count

### Phase 2 (Coming Soon)

- Saved views with filters and sorts
- Board templates
- Workflow automations
- Workspace KPI dashboard

## Tech Stack

- **Frontend**: Next.js 14 (App Router), React 18, TypeScript
- **Styling**: Tailwind CSS, shadcn/ui
- **Backend**: Supabase (Auth, PostgreSQL, Realtime, Storage)
- **Drag & Drop**: @dnd-kit
- **Date Handling**: date-fns
- **Form Validation**: Zod
- **Testing**: Playwright (E2E), Vitest (Unit)

## Prerequisites

- Node.js 18+ and npm
- Supabase account and project
- Supabase CLI (for local development)

## Quick Start

### 1. Clone the Repository

```bash
git clone https://github.com/mpbhealth/orbit.git
cd orbit
```

### 2. Install Dependencies

```bash
npm install
```

### 3. Set Up Environment Variables

Create a `.env.local` file in the project root:

```bash
# Supabase Configuration
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key

# Server-side only - NEVER expose to client
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key

# App Configuration
NEXT_PUBLIC_APP_URL=http://localhost:3000
NEXT_PUBLIC_APP_NAME="MPB Orbit"

# Optional: For due date notification cron
CRON_SECRET=your-cron-secret
```

### 4. Set Up Supabase

#### Option A: Using Supabase Dashboard

1. Create a new project at [supabase.com](https://supabase.com)
2. Go to SQL Editor
3. Run the migration files in order:
   - `supabase/migrations/00001_initial_schema.sql`
   - `supabase/migrations/00002_rls_policies.sql`
   - `supabase/migrations/00003_seed_data.sql` (optional)

4. Create a storage bucket:
   - Go to Storage > Create bucket
   - Name: `attachments`
   - Public: No (private)

5. Copy your project URL and keys from Settings > API

#### Option B: Using Supabase CLI (Local Development)

```bash
# Install Supabase CLI
npm install -g supabase

# Login to Supabase
supabase login

# Start local Supabase
supabase start

# Apply migrations
supabase db push

# Get local credentials
supabase status
```

### 5. Create Storage Policies

In Supabase Dashboard > Storage > attachments bucket > Policies:

**Select Policy:**
```sql
CREATE POLICY "Workspace members can read attachments"
ON storage.objects FOR SELECT
USING (
  bucket_id = 'attachments' AND
  EXISTS (
    SELECT 1 FROM workspace_memberships wm
    JOIN boards b ON b.workspace_id = wm.workspace_id
    WHERE wm.user_id = auth.uid()
    AND wm.status = 'active'
    AND storage.foldername(name)[1] = wm.workspace_id::text
  )
);
```

**Insert Policy:**
```sql
CREATE POLICY "Workspace members can upload attachments"
ON storage.objects FOR INSERT
WITH CHECK (
  bucket_id = 'attachments' AND
  EXISTS (
    SELECT 1 FROM workspace_memberships wm
    WHERE wm.user_id = auth.uid()
    AND wm.status = 'active'
    AND storage.foldername(name)[1] = wm.workspace_id::text
  )
);
```

**Delete Policy:**
```sql
CREATE POLICY "File owners can delete attachments"
ON storage.objects FOR DELETE
USING (
  bucket_id = 'attachments' AND
  owner_id = auth.uid()
);
```

### 6. Create Test User & Seed Data

1. Go to Authentication > Users
2. Click "Add user" > "Create user"
3. Email: `test@mpbhealth.com`
4. Password: `testpass123`
5. Copy the user's UUID from the table

6. Run the seed function in SQL Editor:
```sql
SELECT seed_test_data('your-user-uuid-here');
```

### 7. Run Development Server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) and login with your test credentials.

## Project Structure

```
orbit/
├── src/
│   ├── app/                    # Next.js App Router pages
│   │   ├── (auth)/            # Auth pages (login, signup)
│   │   ├── (app)/             # Authenticated app pages
│   │   └── api/               # API routes
│   ├── components/
│   │   ├── ui/                # shadcn/ui components
│   │   ├── layout/            # Layout components
│   │   ├── boards/            # Board-related components
│   │   ├── table-view/        # Table view components
│   │   ├── kanban/            # Kanban view components
│   │   ├── calendar/          # Calendar view components
│   │   ├── items/             # Item drawer components
│   │   ├── notifications/     # Notification components
│   │   └── shared/            # Shared components
│   ├── lib/
│   │   ├── supabase/          # Supabase clients
│   │   ├── db/                # Database query functions
│   │   ├── actions/           # Server actions
│   │   ├── hooks/             # React hooks
│   │   └── utils/             # Utility functions
│   ├── providers/             # React context providers
│   └── types/                 # TypeScript types
├── supabase/
│   ├── migrations/            # SQL migration files
│   └── config.toml            # Local dev config
├── tests/
│   ├── e2e/                   # Playwright E2E tests
│   └── unit/                  # Vitest unit tests
└── ...config files
```

## Available Scripts

```bash
# Development
npm run dev          # Start development server
npm run build        # Build for production
npm run start        # Start production server

# Code Quality
npm run lint         # Run ESLint
npm run typecheck    # Run TypeScript type checking

# Testing
npm run test         # Run Playwright E2E tests
npm run test:unit    # Run Vitest unit tests

# Database
npm run db:migrate   # Push migrations to Supabase
npm run db:reset     # Reset database
npm run db:types     # Generate TypeScript types from schema
```

## Deployment

### Vercel (Recommended)

1. Push your code to GitHub
2. Import project in Vercel
3. Add environment variables
4. Deploy

### Netlify

1. Push your code to GitHub
2. Import project in Netlify
3. Add environment variables
4. Build command: `npm run build`
5. Publish directory: `.next`

### Environment Variables for Production

Make sure to set these in your deployment platform:

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`
- `NEXT_PUBLIC_APP_URL` (your production URL)
- `CRON_SECRET` (for due date notifications)

## Security

MPB Orbit uses strict Row Level Security (RLS) policies:

- All database access is gated by workspace membership
- Service role key is never exposed to the client
- Storage policies enforce workspace-level access
- Activity logs are insert-only from server-side
- All server actions validate input with Zod

## Contributing

1. Create a feature branch
2. Make your changes
3. Run tests: `npm run test && npm run test:unit`
4. Run linting: `npm run lint`
5. Submit a pull request

## License

Proprietary - MPB Health © 2024. All rights reserved.

---

**MPB Orbit** - Internal Project Command for MPB Health
