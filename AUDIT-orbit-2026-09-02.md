# Audit — ARYX Orbit — 2026-09-02

Mode: FULL SYSTEM AUDIT | Auditor: system-verification-architect + engineering-improve-codebase-architecture
Environment read: Supabase `mezijarhetclovsamhoa` (https://mezijarhetclovsamhoa.supabase.co) + Vercel `aryx-orbit` / `orbit.aryx.pro`  
**Read-only confirmed.** Local `.env.local` also points at this same production project.

Scope in: production app + production database + scheduled jobs + privileged API entrypoints + schema/RLS + engine wiring  
Scope out (explicit): browser write-path e2e (would mutate prod), PHI/HIPAA control evidence, billing (none), Edge Functions (none deployed)

Companion architecture review is in section M.

---

## Coverage

| Layer | Inventoried | Verified (CONFIRMED) | Sampled (INFERRED) | Untouched |
|---|---|---|---|---|
| App routes / pages | 32 | 18 critical paths traced to store | 8 (settings, messages, dashboard, templates) | remaining control-level UI |
| API routes | 13 | 10 auth/side-effect traces | 3 (search, icon, subitems) | — |
| Server action files | 17 | 6 high-blast (items, boards, automations, station, workspaces, csv) | 11 | per-export permission matrix |
| Public tables | 45 | existence, RLS on/off, key columns | policy predicates | tenant-isolation runtime tests |
| Migrations | 29 repo / 16 ledger | ledger vs objects | — | every object in every file |
| Engines | 10 | 8 | 2 (AI copilot, CSV) | — |
| Interactive controls | hundreds | representatives only | settings save, board chrome, station | **most buttons/modals UNVERIFIED** |
| Role × action matrix | 4 roles (owner/admin/member/viewer + super_admin) | helpers exist | — | **runtime role tests UNVERIFIED** |

`SETTINGS-*`, board table actions, item drawer fields, message composer, station widgets: sampled, not exhausted. Untouched surfaces are **unknown**, not passing.

## RESUME HERE

Next uninspected surface: per-control board table / item drawer (ITEM-DRAWER-*), then message composer and station widget writes.  
Blocked on: explicit authorization to mutate preview/prod for write-path proof; `board_items` row count is 0 so item CRUD cannot be proven from live data.

---

## Phase 0 — Define truth

**User intent:** prove the running system works; find gaps, unshipped modules/engines, and broken wiring.

**Authoritative requirements:** no product spec / ticket ledger in-repo. Inferred from migrations, nav, and `c877d28 feat: Complete full feature plan implementation` plus Wave 1 board kernel. Statuses below are INFERRED intent unless labeled otherwise.

**Tenant model:** a row is bound to a workspace via `workspace_id` or via `board_id → boards.workspace_id`. Membership is `workspace_memberships`. Board visibility added (`workspace` / `private` / `shareable`). RLS helper RPCs (`is_workspace_member`, `can_view_board`, …) are SECURITY DEFINER and callable by `authenticated`.

**Critical workflows (blast-radius order):**

1. Auth / session / password reset
2. Tenant isolation (workspace membership)
3. Privileged unattended paths (cron, inbound webhooks, public forms, digest)
4. Board item create → persist → reload
5. Automations
6. Notifications
7. Station / quicklinks / broadcasts
8. Dashboards / views / templates
9. Admin tools / integrations

### Requirements Ledger

| Req ID | Source | Requirement | Owner surface | Priority | Status |
|---|---|---|---|---|---|
| REQ-AUTH-01 | INFERRED | Login/signup persist session and enter app | `/login`, `/signup`, `/auth/callback` | P0 | FUNCTIONAL WITH RISKS (forgot-password missing) |
| REQ-BOARD-01 | INFERRED | Create/list/edit board items; reload shows them | board table + `createItem` + `getBoardItems` | P0 | **BROKEN** (`parent_id` filter on missing column) |
| REQ-AUTO-01 | `00008`, vercel cron | Rules fire on events and on schedule | automations UI + engine + cron | P1 | **BROKEN** (engine unwired) |
| REQ-FORM-01 | `00013` | Public forms create items | `/forms/[slug]`, `/api/forms/submit` | P1 | **NOT IMPLEMENTED** in prod schema |
| REQ-HOOK-01 | `00012` | Workspace outbound webhooks | `/webhooks`, `webhooks` table | P1 | **NOT IMPLEMENTED** in prod schema |
| REQ-TIME-01 | `00011` | Time tracking on items | item drawer, dashboard widgets | P2 | **NOT IMPLEMENTED** in prod schema |
| REQ-DEP-01 | `00010_phase3` | Item dependencies | item drawer | P2 | **NOT IMPLEMENTED** in prod schema |
| REQ-SUB-01 | `00009_phase3` | Subitems / `parent_id` / `start_date` | item drawer, timeline, my-work | P1 | **NOT IMPLEMENTED** in prod schema |
| REQ-AUDIT-01 | `00020` | Persist admin audit log | `logAuditAction` | P2 | **NOT IMPLEMENTED** (console fallback) |
| REQ-NOTIF-01 | INFERRED | Due-soon notifications | `/api/notifications/check-due` | P1 | **BROKEN** (not scheduled) |
| REQ-QL-01 | station / `00014` | Quicklink galaxies list | `/quicklinks` | P1 | **BROKEN** (`is_shared` never migrated) |
| REQ-DIGEST-01 | `vercel.json` | Weekday morning briefing | `/api/orbit/daily-digest` | P1 | **BROKEN** (GET cron + no email + unauth GET) |
| REQ-WAVE1-01 | Wave 1 commit | Column types + board IA + recycle bin | boards, recycle-bin | P1 | FUNCTIONAL WITH RISKS (types live; list path broken) |

---

## Drift Register (Phase 0b)

| Artifact | Repo | Deployed | Class | Risk |
|---|---|---|---|---|
| Next.js app | `c8a8742` | Vercel prod `dpl_3W9Me6Vh5CbwW7Ehvdv79NbE9kZ2` sha `c8a8742` | **identical** | App code matches HEAD |
| Edge Functions | none in repo | none deployed | identical | — |
| `vercel.json` crons | automations hourly + digest weekdays 06:00 | `/api/automations/cron` invoked 3×/24h | live, **wrong method** | GET is health-only |
| `pg_cron` | jobs in later migrations | `cron.job` relation **does not exist** | repo-ahead | no DB scheduler |
| `00009_phase3_subitems.sql` | present | ledger has `00009_phase2_dashboards` only; `parent_id`/`start_date` absent | **repo-ahead / stamped-collision** | board list swallows error → empty |
| `00010`–`00013`, `00016`–`00020` | present | not in `schema_migrations`; objects absent | **repo-ahead** | forms/webhooks/time/deps/audit unshipped |
| `00014`/`00015`/`00017`/`00018`/`00019` | present | objects exist (stations, tools, broadcasts, super_admin) but versions not in ledger | **applied out-of-band** | next `db push` can diverge |
| `20260702184641_board_list_schema_migrations_rpc` | absent | in ledger | **prod-only** | unreviewed RPC `board_list_schema_migrations` |
| `20260707125823_board_sync_reader_setup` | absent | in ledger | **prod-only** | unreviewed |
| `00021_grant_rls_helpers` | `00021_…` | stamped `20260902154551` | renamed-applied | OK if objects match |
| Wave 1 board IA / column types | timestamped files | stamped with nearby timestamps; enum + `boards.visibility`/`folder_id`/`deleted_at` live | identical enough | — |
| `quicklink_galaxies.is_shared` | queried in TS | **column does not exist**; **no migration ever adds it** | **repo-only column** | quicklinks 500/empty |
| `increment_quicklink_visit` RPC | called in TS | **not in `pg_proc`** | repo-only | click counts no-op |
| Duplicate migration versions | `00009`×2, `00010`×2, `00012`×2, `00014`×2 | CLI cannot apply remaining files safely | repo defect | blocks honest migrate |

Recent production errors (Vercel clusters, last 24h):

| Digest / error | Last deploy | Status now |
|---|---|---|
| `755008237` Event handlers on `/home` | `dpl_AWzm7KSX2tzZdZXnwB4jqDVALk7o` | **fixed** on current sha (INFERRED from later deploys; no new cluster) |
| `2968107586` Lucide functions on recycle-bin | `dpl_BE6NZCmHH1Txw6GttDor9yBbTRBi` | **fixed** on `49c2b25`+ |
| `42703` `quicklink_galaxies.is_shared` | `dpl_8WzM41rL3FzQxzGNL5ooiB1cDU4M` | **still live** — column still missing [CONFIRMED] |

---

## Feature Surface Matrix (Phase 2)

Status: GREEN / YELLOW / RED / GRAY

| ID | Module | Surface | Action | Expected Result | Backend | DB/External | Status |
|---|---|---|---|---|---|---|---|
| AUTH-LOGIN-01 | Auth | `/login` | Sign in | Session + `/home` | `login` action | `auth.users` | YELLOW |
| AUTH-SIGNUP-01 | Auth | `/signup` | Create account | Profile + workspace | `signup` | `profiles`, trigger | YELLOW |
| AUTH-FORGOT-01 | Auth | `/forgot-password` | Reset password | Reset email | none | none | **RED** — link exists, **no page** |
| HOME-01 | Home | `/home` | Land after auth | Redirect to station or welcome | layout + page | memberships | YELLOW (prior 500 fixed) |
| BOARD-LIST-01 | Boards | `/boards` | List boards | Boards + folders | `getBoards` | `boards`, `board_folders` | YELLOW |
| BOARD-ITEM-01 | Boards | board table | Create item | Row persists and reappears | `createItem` | `board_items` | **RED** — write can succeed; `getBoardItems` filters missing `parent_id` and returns `[]` |
| BOARD-ITEM-02 | Boards | board table | List items | All top-level items | `getBoardItems` | `board_items.parent_id` | **RED** |
| BOARD-VIEW-01 | Boards | kanban/calendar/timeline/chart/workload | Switch display | Same items, different surface | `getBoardPageData` | same | **RED** (same list) |
| BOARD-CSV-01 | Boards | import/export | File round-trip | Items+cells | `csv` actions | `board_items`, `item_cells` | YELLOW — code live, 0 items, export uses `getBoardItems` |
| MYWORK-01 | My Work | `/my-work` | See assigned items | Assigned top-level items | page query | `parent_id`, `start_date` | **RED** |
| CAL-01 | Calendar | workspace calendar | See dated items | Items on dates | page query | `parent_id`, `start_date` | **RED** |
| BIN-01 | Recycle | `/recycle-bin` | Restore/purge | Soft-deleted boards | board actions | `boards.deleted_at` | YELLOW (RSC bug fixed; restore RPCs exist) |
| AUTO-UI-01 | Automations | `/automations` | Create rule | Row in `automation_rules` | actions | `automation_rules` | YELLOW (Cancel is no-op; table exists; 0 rules) |
| AUTO-EVT-01 | Automations | item events | Fire rule | Side effects | `/api/automations/evaluate` | engine | **RED** — **zero callers** in repo |
| AUTO-CRON-01 | Automations | Vercel cron | Due/overdue jobs | Engine runs hourly | GET `/api/automations/cron` | engine | **RED** — GET is health JSON only |
| FORM-UI-01 | Forms | board `/forms` | Build form | Persist form | `public_forms` | missing table | **RED** |
| FORM-PUB-01 | Forms | `/forms/[slug]` | Public submit | Create item | `/api/forms/submit` + RPCs | missing table + missing RPCs | **RED** |
| HOOK-WS-01 | Webhooks | `/webhooks` | CRUD + test | Deliver signed POST | `webhooks` table | **missing** | **RED** — page not in sidebar |
| TIME-01 | Time | item drawer | Log time | `time_entries` row | actions + client | **missing table** | **RED** |
| DEP-01 | Dependencies | item drawer | Link items | `item_dependencies` | actions + picker | **missing table** | **RED** |
| SUB-01 | Subitems | item drawer | Add child | `parent_id` set | `createSubitem` | **missing column** | **RED** |
| QL-01 | Quicklinks | `/quicklinks` | List galaxies | Personal + shared | `getGalaxiesWithLinks` | `is_shared` | **RED** |
| STATION-01 | Station | `/station` | Load station | Widgets + briefing | `getOrCreateStation` | `user_stations` (3 rows) | YELLOW |
| DIGEST-CRON-01 | Digest | Vercel cron GET | All-user briefings | Store + email | GET `/api/orbit/daily-digest` | stations | **RED** — GET requires query params; email is `console.log` |
| DIGEST-GET-01 | Digest | unauth GET | Preview | Should 401 | GET with userId+workspaceId | service role | **RED** — **no auth** |
| ORBIT-WH-01 | Connect | inbound webhook | Authenticated ingest | Signals cached | POST `/api/orbit/webhooks/[key]` | 5 enabled, **0 secrets** | **RED** — HMAC skipped when no secret |
| NOTIF-DUE-01 | Notifications | due checker | Notify assignees | `notifications` rows | GET `/api/notifications/check-due` | not in `vercel.json` | **RED** |
| AI-01 | Copilot | `/api/ai/copilot` | Generate | `ai_runs` + model | Gemini | `GOOGLE_*` UNVERIFIED | YELLOW |
| DASH-01 | Dashboard | `/dashboard` | Widgets | Counts from items | page + widgets | `parent_id`, `time_entries` | **RED**/YELLOW |
| MSG-01 | Messages | `/messages` | Send/read | Persist messages | actions | `workspace_channels` (2), 0 messages | YELLOW |
| TPL-01 | Templates | `/templates` | Apply template | New board | RPC `create_board_from_template` | `board_templates` 0 rows | YELLOW |
| ADMIN-01 | Admin | tools/integrations/broadcasts | CRUD | Persist | station/orbit-connect | tables exist | YELLOW |
| AUDIT-01 | Audit | admin writes | Persist trail | `audit_logs` | `logAuditAction` | **missing table** | **RED** |

---

## Wiring Matrix (Phase 3) — critical paths only

| ID | Control | Handler | Server | Domain | Authz | Store | Persisted | Reload | Class |
|---|---|---|---|---|---|---|---|---|---|
| BOARD-ITEM-01 | add row | `handleAddItem` | `createItem` | insert | session + RLS | `board_items` | likely yes | **no** — list uses `parent_id` | **RED** |
| AUTO-EVT-01 | status/item change | *none* | evaluate route unused | engine | **none on route** | would use service role | n/a | n/a | **RED** |
| AUTO-CRON-01 | scheduler | Vercel GET | GET health | *not called* | GET open | none | no | n/a | **RED** |
| FORM-PUB-01 | public submit | client POST | `/api/forms/submit` | `submitPublicForm` | public (intended) | `public_forms` **absent** | no | n/a | **RED** |
| QL-01 | page load | RSC | `getGalaxiesWithLinks` | select `is_shared` | session | column absent | empty `[]` | empty | **RED** |
| DIGEST-GET-01 | anyone with IDs | GET | `generateDigest` | service role | **none** | reads items/stations | n/a | n/a | **RED** |
| ORBIT-WH-01 | external POST | route | `processWebhookEvent` | service role | HMAC **optional** | `orbit_webhook_events` + cache | yes | n/a | **RED** |
| AUTH-FORGOT-01 | link | navigation | *no route* | — | — | — | — | 404 | **RED** |
| SETTINGS-SAVE-01 | Save name | `updateWorkspace` | action | session | membership INFERRED | `workspaces` | INFERRED | refresh | YELLOW |
| STATION-01 | open Station | `getOrCreateStation` | action | session | `user_stations` | 3 rows live | yes | YELLOW |

---

## Database Integrity Findings (Phase 4)

**Live public tables (45):** profiles, workspaces, memberships, boards (+ folders, groups, columns, items, cells, comments, attachments, views, templates, memberships), notifications, activity_log, automations (rules/runs/events), dashboards/widgets, dock prefs, channels/messages/presence, ai_runs, orbit_* (tools, categories, integrations, secrets, signal_cache, webhook_events), user_stations, station_widgets, quicklink_*, broadcasts, integration_connections/signals, role_templates, rituals.

**Missing vs repo types/code (CONFIRMED empty catalog):** `public_forms`, `form_submissions`, `webhooks`, `webhook_logs`/`webhook_deliveries`, `time_entries`, `item_dependencies`, `audit_logs`.

**Missing columns on `board_items` (CONFIRMED):** `parent_id`, `start_date`. Live columns: `id, board_id, group_id, name, position, assignee_id, due_date, created_by, created_at, updated_at, deleted_at, version`.

**Missing column on `quicklink_galaxies` (CONFIRMED):** `is_shared` — also **absent from every migration file**.

**`board_columns`:** `id, board_id, key, name, type, config, position, created_at`. Wave 1 `column_type` enum is live (legacy + long_text/dropdown/email/phone/file/rating/timeline). No `settings`/`width` columns — code uses `config` (OK).

**Row counts (structure only):** 2 users, 6 workspaces, 6 memberships, 2 boards, 6 groups, 10 columns, **0 items**, 0 cells, 0 views, 0 automation rules, 3 stations, 186 tools, 30 integrations (5 enabled), 0 integration secrets, 1 galaxy, 3 quicklinks.

**RLS:** enabled on all listed public tables. Permissive `true` policies: profiles SELECT for `{public}`; role_templates SELECT for `{public}`; orbit_webhook_events INSERT `WITH CHECK true` for `service_role` only. SECURITY DEFINER helpers are callable by `authenticated` (Supabase advisor WARN ×23) — expected pattern if bodies check `auth.uid()`, **body audit UNVERIFIED**.

**Tenant key:** no `org_id`. Isolation is workspace membership. `board_memberships` has 0 rows — board-level sharing may be unused.

**Clients:** 3 factories (`server.createClient`, `server.createAdminClient`, `browser.createClient` + singleton). Plus **inline `createClient(url, SERVICE_ROLE)`** in daily-digest, check-due, and orbit webhooks — a fourth privileged client path.

---

## Engine Findings (Phases 7–10)

| Engine | Trigger | Shared lib | Idempotent | Observability | Prod verdict |
|---|---|---|---|---|---|
| Automations | UI create; **event route unused**; cron GET no-op | `lib/automations/engine.ts` | no lock / no unique run key | `automation_runs` unused | **dead** |
| Due notifications | intended cron | route only | insert without unique | none | **unscheduled** |
| Daily digest | Vercel GET 06:00 UTC weekdays | route-local + service role | none | station `last_briefing_*` | **cron cannot succeed**; email is stub |
| Public forms | public POST | `lib/db/forms.ts` | slug unique (migration, not applied) | submission table missing | **unshipped** |
| Outbound webhooks | item events (intended) | `lib/db/webhooks.ts` | — | — | **unshipped** + **parallel** to Orbit inbound |
| Orbit inbound webhooks | public POST | route + `orbit-connect` | event row | `orbit_webhook_events` | **live and under-authenticated** |
| Orbit signals | pull route (admin) + webhook | `upsert_signal_cache` | RPC | `orbit_signal_cache` 0 rows | YELLOW |
| Time tracking | item UI | `lib/db/time-entries.ts` + client queries | — | — | **unshipped** |
| Dependencies | item UI | `lib/db/dependencies.ts` | — | — | **unshipped** |
| Audit log | various actions | `lib/utils/audit-log.ts` | — | console only | **unshipped** |
| AI copilot | authenticated POST | route | `ai_runs` (1 row) | `ai_runs` | YELLOW |
| CSV | board chrome | `lib/csv/*` | no staging table (by design) | none | YELLOW; export uses broken list |

**Vercel Cron (Doctrine 4b):** `/api/automations/cron` **was invoked** (3 hits / 24h). GET handler returns `{ status: "ok", jobs: [...] }` and does not call the engine. Scheduler success ≠ work done.

**`/api/notifications/check-due`:** not in `vercel.json`. Never in 24h path counts.

**`/api/orbit/daily-digest`:** not in 24h path counts (schedule is 06:00 UTC; first deploys were after that window). GET without params returns 400 — that is what cron will send.

Middleware/`src/proxy.ts` **skips all `/api/*`**. Every API route is the auth boundary. Several do not enforce one.

---

## Permission / role (Phase 11)

- Server actions generally call `getUser()` (exceptions: `deleteWidgetAction` / `addWidgetAction` and view actions rely on RLS only).
- UI hides admin via `canManageWorkspace` — **must not be treated as authorization**. Widget delete has no membership check in the action [INFERRED risk].
- Super-admin column exists on `profiles`.
- `is_super_admin(uid)` is SECURITY DEFINER and executable by authenticated users — confirm it only returns boolean for a given uid (advisor WARN).
- Runtime cross-tenant tests: **UNVERIFIED** (would require a second session against prod or a copy).

---

## Defect Register

| ID | Sev | Module | Defect | Reproduction | Root Cause | Evidence | Label | Recommended Fix |
|---|---|---|---|---|---|---|---|---|
| D-001 | **P0** | Digest | Unauthenticated GET generates a user briefing via service role | `GET /api/orbit/daily-digest?userId=&workspaceId=` | No session/cron check on GET | `src/app/api/orbit/daily-digest/route.ts:91-113`; middleware skips `/api` | CONFIRMED | Require `CRON_SECRET` or session; never accept raw userId from query without authz |
| D-002 | **P0** | Connect | Inbound webhook writes + upserts signals without HMAC when no secret | POST with `X-Workspace-Id` + enabled key | 5 integrations enabled, 0 secrets; HMAC only if secret exists | SQL `enabled=5, secrets=0`; `route.ts:61-93` | CONFIRMED | Require secret; reject if missing; do not skip HMAC |
| D-003 | **P0** | Automations | `/api/automations/evaluate` uses service role, no auth, **and is the only event trigger** | POST `{event, workspaceId}` | No `getUser`; no callers | `evaluate/route.ts:11-33`; ripgrep single file | CONFIRMED | Delete or lock with session + membership; call engine from item/comment actions instead |
| D-004 | **P1** | Boards | Item list always empty / My Work / calendar fail | Open any board or `/my-work` after creating items | `getBoardItems` and pages filter `parent_id` / select `start_date`; columns never migrated (`00009` collision) | `items.ts:24-31`; live columns list; migration `00009_phase3_subitems.sql:9-12`; ledger `00009` = dashboards | CONFIRMED | Apply `parent_id`/`start_date` **or** stop querying them until applied |
| D-005 | **P1** | Automations | Scheduled automations never run | Wait for hourly cron | Vercel Cron GETs a health handler | `cron/route.ts:59-65`; Vercel 3 hits; `vercel.json` | CONFIRMED | Run jobs on GET (or configure POST) after verifying `CRON_SECRET` |
| D-006 | **P1** | Digest | Cron cannot generate all-user digests; email is fake success | Weekday 06:00 UTC GET | GET requires userId/workspaceId; `sendDigestEmail` only `console.log` | `daily-digest/route.ts:91-100`, `419-421` | CONFIRMED | Move all-user run to authenticated GET; implement provider or remove UI claim |
| D-007 | **P1** | Notifications | Due-soon job never scheduled | Wait 24h | Route not in `vercel.json` | `vercel.json` vs `check-due/route.ts` | CONFIRMED | Add cron **or** fold into automations GET |
| D-008 | **P1** | Quicklinks | Galaxies fail / empty | Open `/quicklinks` | Query `is_shared` which was never migrated | prod error `42703`; grep migrations = 0 hits; `quicklinks.ts:62` | CONFIRMED | Add column + RLS **or** query `visibility` only |
| D-009 | **P1** | Auth | Forgot-password 404 | Click link on login (7 hits/24h) | `href="/forgot-password"` and no page | `auth-form.tsx:347`; no `forgot-password` route; Vercel path count 7 | CONFIRMED | Add page + Supabase reset flow |
| D-010 | **P1** | Forms / Webhooks / Time / Deps / Subitems / Audit | Full modules in UI/lib, absent in prod | Open `/forms`, `/webhooks`, time tracker | Duplicate version prefixes; later migrations never applied | catalog empty; 0 matching RPCs | CONFIRMED | One ordered migration pass; hide UI until objects exist |
| D-011 | **P2** | Nav | Outbound webhooks page orphaned | Direct URL only | Not in sidebar | `sidebar.tsx` vs `webhooks/page.tsx` | CONFIRMED | Link from settings **after** table exists |
| D-012 | **P2** | Automations UI | Cancel button no-op | Click Cancel | `onClick={() => {}}` | `AutomationsContent.tsx:564` | CONFIRMED | Close dialog |
| D-013 | **P2** | Dashboards | Widget mutate has no `getUser` | call action | RLS-only | `dashboards.ts:23-36` | INFERRED | Add session + can-manage check |
| D-014 | **P2** | Audit | Admin actions claim logging | any audited action | `audit_logs` missing; catch → console | `audit-log.ts:68-73` | CONFIRMED | Apply `00020` or stop claiming persistence |
| D-015 | **P2** | Quicklinks | Visit increment RPC missing | click link | `increment_quicklink_visit` not in `pg_proc`; `.catch(() => {})` | function list; `quicklinks.ts:328` | CONFIRMED | Use existing `track_quicklink_click` only |
| D-016 | **P2** | Hygiene | Local env = production | any local script | `.env.local` host `mezijarhetclovsamhoa` | env host print | CONFIRMED | Point local at a branch/local stack |
| D-017 | **P2** | Migrations | Duplicate versions + prod-only stamps | `supabase db push` | two files share `00009`/`00010`/`00012`/`00014` | `ls supabase/migrations` vs `list_migrations` | CONFIRMED | Renumber; commit prod-only SQL |
| D-018 | **P3** | Profiles | Profiles SELECT to `public` using `true` | anon REST | policy | `pg_policies` | CONFIRMED | Restrict to authenticated + need-to-know |
| D-019 | **P3** | Advisors | 23 SECURITY DEFINER EXECUTE grants | REST `/rpc/*` | default PUBLIC execute | get_advisors security | CONFIRMED | Revoke EXECUTE from `anon`/`authenticated` where helpers are internal |

---

## Missing / Partial Implementation Register

| Module | Code | Schema live | Wired to trigger | User-reachable | Status |
|---|---|---|---|---|---|
| Subitems | yes | no | n/a | item drawer | NOT IMPLEMENTED |
| Dependencies | yes | no | n/a | item drawer | NOT IMPLEMENTED |
| Time tracking | yes | no | n/a | drawer + dashboard widgets | NOT IMPLEMENTED |
| Public forms | yes | no | public API | board + `/forms/[slug]` | NOT IMPLEMENTED |
| Outbound webhooks | yes | no | no | orphan page | NOT IMPLEMENTED |
| Audit logs | yes | no | swallow | invisible | NOT IMPLEMENTED |
| Automations engine | yes | rules table yes | **no** | UI only | PARTIAL |
| Daily digest email | stub | station cols yes | cron wrong | Station briefing | PARTIAL / fake success |
| Due notifications | yes | notifications yes | unscheduled | inbox | PARTIAL |
| Orbit Connect inbound | yes | yes | yes, under-auth | admin integrations | FUNCTIONAL WITH RISKS |
| Column type platform | yes | enum yes | board chrome | add-column | FUNCTIONAL WITH RISKS |
| Board IA (folders, visibility, recycle) | yes | columns yes | UI | sidebar | FUNCTIONAL WITH RISKS |
| Station / tools / broadcasts | yes | yes | mostly | nav | FUNCTIONAL WITH RISKS |
| Messages | yes | channels yes, 0 msgs | sampled | nav | YELLOW |
| CSV import/export | yes | items/cells | export uses broken list | board | PARTIAL |
| Forgot password | link only | Auth API | no page | login | BROKEN |
| Edge Functions | none | none | — | — | GRAY (none planned in repo) |

---

## Plan-to-Production Matrix

| Requirement | Planned (migration/nav) | Code | Wired | Persisted | Tested | Production Ready | Evidence |
|---|---|---|---|---|---|---|---|
| Phase 2 boards/views/templates/dashboards/automations UI | ✔ | ✔ | partial | tables yes / 0 rows | no | **NO** (automations dead; item list broken) | D-004, D-005 |
| Phase 3 subitems/deps/time | ✔ files | ✔ | UI | **no** | no | **NO** | catalog empty |
| Phase 4 forms/webhooks | ✔ files | ✔ | UI/API | **no** | no | **NO** | catalog empty |
| Orbit universe / station / connect | ✔ objects live | ✔ | partial | yes | no | **WITH RISKS** | D-002, D-008 |
| Super admin / audit | super_admin col live; audit file | ✔ | audit no-ops | audit **no** | no | **NO** for audit | D-014 |
| Wave 1 column platform + board IA | ✔ applied | ✔ | list broken | types/visibility yes | no | **NO** until D-004 | enum live |
| CSV without staging | ✔ commit `c8a8742` | ✔ | export→getBoardItems | — | no | **NO** until D-004 | `csv.ts` imports `getBoardItems` |

---

## Verification Results

| Case | Result | Label |
|---|---|---|
| Name prod project before query | `mezijarhetclovsamhoa` | CONFIRMED |
| Vercel prod sha == git HEAD | `c8a8742` | CONFIRMED |
| Edge functions | none | CONFIRMED |
| `cron.job` | relation missing | CONFIRMED |
| Vercel automations cron fires | 3 hits / 24h | CONFIRMED |
| Those hits run the engine | GET health only | CONFIRMED |
| Phase 3/4 tables exist | `[]` | CONFIRMED |
| `board_items.parent_id` | absent | CONFIRMED |
| `is_shared` in migrations | 0 files | CONFIRMED |
| Quicklinks prod error `42703` | Vercel cluster | CONFIRMED |
| Evaluate route callers | 1 file (itself) | CONFIRMED |
| Forgot-password page | absent; 7 requests | CONFIRMED |
| Item create → reload | not executed (would write prod; 0 existing items) | UNVERIFIED |
| Cross-tenant RLS | policy read only | UNVERIFIED |
| CRON_SECRET set on Vercel | not listed | UNVERIFIED |
| Gemini key / copilot live | 1 `ai_runs` row | UNVERIFIED success path |
| Browser control sweep | not run | UNVERIFIED |

---

## Repair Plan (not authorized — do not apply without go-ahead)

Order: stop leaks → unblock core list → hide or ship unshipped modules → one engine for automations.

| # | Change | Rollback | Notes |
|---|---|---|---|
| 1 | Auth-gate digest GET/POST; require HMAC on orbit webhooks; lock or remove evaluate | revert route | P0, no schema |
| 2 | Add `parent_id` + `start_date` **or** remove those filters from all reads | drop columns if unused | P1 core UX |
| 3 | Cron GET runs automations (+ optional due-soon) with `CRON_SECRET` | revert | P1 |
| 4 | `is_shared` column **or** rewrite queries to `visibility` | drop column | P1 |
| 5 | Forgot-password page | delete page | P1 |
| 6 | Single migration stream: renumber duplicates, apply forms/webhooks/time/deps/audit **or** feature-flag UI off | restore backup | P1/P2 |
| 7 | Call automation engine from item/comment/status actions (one engine, many triggers) | remove hooks | architecture |
| 8 | Commit prod-only SQL into repo | — | drift |
| 9 | Point `.env.local` at non-prod | — | hygiene |

---

## Architecture (engineering-improve-codebase-architecture)

### Current flow

Several domains have **UI + lib + (sometimes) API** but the production schema or trigger never landed. Automations are the clearest split-brain: rules CRUD can persist, the engine can execute with the service role, and **nothing in the write path calls it**. Scheduled work is declared in `vercel.json` but the live handler is a health check. Outbound `webhooks` and inbound `orbit_webhook_events` are two systems. `audit_logs` vs `activity_log`, `increment_quicklink_visit` vs `track_quicklink_click`, `integration_connections` vs `orbit_integrations` are parallel stores.

```mermaid
flowchart LR
  UI[UI / server actions] -->|item write| Items[board_items]
  UI -->|rule CRUD| Rules[automation_rules]
  CronGET[Vercel GET cron] -->|health JSON only| Health[no engine]
  Evaluate[POST /api/automations/evaluate] -.->|unused + unauth| Engine[lib/automations/engine]
  Engine -.->|never reached| Effects[notify / assign / comment]
  FormsUI[Forms UI] -.->|missing tables| PublicForms[public_forms]
  HookUI[Webhooks page] -.->|missing tables| Outbound[webhooks]
  OrbitWH[POST orbit webhooks] -->|service role, HMAC optional| Signals[orbit_signal_cache]
```

### Proposed flow

| Concern | Pattern |
|---|---|
| Destination | Keep `lib/automations/engine.ts` as the only executor |
| Trigger | Item/comment/status actions + cron GET call the same functions; delete or lock evaluate-as-public-API |
| Dedup | `automation_runs` unique `(rule_id, item_id, trigger_hash, window)` |
| Forms/webhooks/time/deps | Apply **one** migration series; until then, do not render those nav/drawer tabs |
| Webhooks | Inbound Orbit Connect stays; outbound workspace webhooks are a second engine only after the table exists |
| Quicklinks | One RPC (`track_quicklink_click`); one sharing column (`visibility` already live) |
| Audit | Write `activity_log` **or** ship `audit_logs`, not a console fallback that looks like success |
| Editability | N/A until ingest exists; when Connect writes boards/items, set `metadata.auto_generated` |

### File list (when authorized)

- Routes: `daily-digest`, `automations/cron`, `automations/evaluate`, `orbit/webhooks/[integrationKey]`
- Reads: `lib/db/items.ts`, `my-work/page.tsx`, `calendar/page.tsx`, `dashboard/page.tsx`
- Quicklinks: `lib/actions/quicklinks.ts` + one migration **or** query rewrite
- Auth: `app/(auth)/forgot-password/page.tsx`
- Migrations: renumber + apply missing objects; commit prod-only RPCs

### Trade-off

Applying every leftover `00009`–`00020` file in order will fail on version collisions and may re-create objects that were applied out-of-band. Inventory live objects first, then ship **additive** migrations only for the missing relations/columns.

---

## Release Decision

# **NO-GO**

Unresolved **P0** (D-001, D-002, D-003) and **P1** (D-004–D-010). Wave 1 and Station can render; the core board item loop is not production-complete; unattended paths are either open, no-ops, or backed by missing tables.

Do not mark modules SHIPPED. Repair is a separate authorized phase.

---

## Evidence Log

1. **Env target** — `NEXT_PUBLIC_SUPABASE_URL` host `mezijarhetclovsamhoa.supabase.co`; `supabase/config.toml` `project_id`; `.temp/linked-project.json` same. [CONFIRMED]
2. **Deploy** — Vercel latest production `githubCommitSha=c8a8742c3f92801104a126df791915a7b75d9c0b` = `git rev-parse HEAD`. [CONFIRMED]
3. **Tables** — `information_schema.tables` public list (45). Phase 3/4 names → `[]`. [CONFIRMED]
4. **board_items columns** — no `parent_id` / `start_date`. [CONFIRMED]
5. **Functions** — no `get_public_form_by_slug`, `submit_public_form`, `increment_quicklink_visit`. [CONFIRMED]
6. **Cron** — `cron.job` error `42P01`. [CONFIRMED]
7. **Vercel paths 24h** — `/api/automations/cron` = 3; no digest/check-due; `/forgot-password` = 7. [CONFIRMED]
8. **Integrations** — 30 total, 5 enabled, 0 secrets. [CONFIRMED]
9. **is_shared migrations** — ripgrep 0 in `supabase/migrations`. [CONFIRMED]
10. **Evaluate callers** — ripgrep only `evaluate/route.ts`. [CONFIRMED]
