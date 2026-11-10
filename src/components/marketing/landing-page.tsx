import type { ReactNode } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  Bell,
  Calendar,
  Check,
  FileText,
  Inbox,
  LayoutGrid,
  Lock,
  MessagesSquare,
  Rocket,
  Shield,
  Sparkles,
  Workflow,
  Zap,
} from "lucide-react";
import { AryxLogo } from "@/components/brand/aryx-logo";
import { ARYX_BRAND } from "@/lib/aryx-brand";
import { LandingFaq } from "@/components/marketing/landing-faq";
import { LandingNav } from "@/components/marketing/landing-nav";
import {
  BENEFITS,
  COMPARE,
  ECOSYSTEM,
  INTEGRATION_GROUPS,
  MARQUEE,
  PLANS,
  PROBLEM_CARDS,
  PROOFS,
  ROLES,
  SECURITY,
  STEPS,
  TEAM_POINTS,
} from "@/components/marketing/landing-content";
import styles from "@/components/marketing/landing.module.css";

function Arrow() {
  return (
    <span className={styles.primaryArrow} aria-hidden="true">
      →
    </span>
  );
}

function StationMock() {
  return (
    <div className={styles.stage}>
      <p className={styles.srOnly}>
        Illustration of Station, with due work, a mention, and an automation recipe beside the board.
      </p>
      <div className={`${styles.float} ${styles.floatA}`} aria-hidden="true">
        <span>
          <span className={styles.floatKicker}>Due today</span>
          <strong>Enrollment launch checklist</strong>
          <span>Station briefing</span>
        </span>
      </div>
      <div className={`${styles.float} ${styles.floatB}`} aria-hidden="true">
        <span>
          <span className={styles.floatKicker}>Mention</span>
          <strong>Enroll launch</strong>
          <span>Inbox</span>
        </span>
      </div>
      <div className={`${styles.window} ${styles.rise}`} aria-hidden="true">
        <div className={styles.windowBar}>
          <div className={styles.barSide}>
            <div className={styles.dots}>
              <span />
              <span />
              <span />
            </div>
            <span className={styles.live}>
              <i /> Live
            </span>
          </div>
          <div className={styles.url}>orbit.aryx.pro/station</div>
          <div className={styles.barSide} aria-hidden="true" />
        </div>
        <div className={styles.windowBody}>
          <div className={styles.side}>
            {["Station", "My Work", "Boards", "Inbox", "Calendar"].map((item) => (
              <span key={item} className={item === "Station" ? styles.sideActive : undefined}>
                {item}
              </span>
            ))}
          </div>
          <div className={styles.mainPane}>
            <p className={styles.eyebrow}>Good morning</p>
            <p className={`${styles.display} ${styles.mockTitle}`}>Station is ready</p>
            <div className={styles.stats}>
              {[
                ["4", "Due today"],
                ["2", "Mentions"],
                ["6", "In review"],
              ].map(([value, label]) => (
                <div key={label} className={styles.stat}>
                  <strong>{value}</strong>
                  <span>{label}</span>
                </div>
              ))}
            </div>
            <div className={styles.rows}>
              {[
                ["Board standup brief", "Now"],
                ["Enrollment launch checklist", "Due today"],
                ["Advisor rollout", "In review"],
              ].map(([name, when]) => (
                <div key={name} className={styles.row}>
                  <span>{name}</span>
                  <span>{when}</span>
                </div>
              ))}
            </div>
            <div className={styles.dockStrip}>
              {["Boards", "Inbox", "Calendar", "Automations"].map((item) => (
                <span key={item}>{item}</span>
              ))}
            </div>
          </div>
          <aside className={styles.previewCol}>
            <p className={styles.eyebrow}>Launch board</p>
            <div className={styles.miniBoard}>
              <div>
                <p>To do</p>
                <span>Scope SSO handoff</span>
                <span>Map workspace roles</span>
              </div>
              <div>
                <p>In progress</p>
                <span>Station briefing</span>
                <span>Automation rules</span>
              </div>
              <div>
                <p>Done</p>
                <span>Brand palettes</span>
              </div>
            </div>
          </aside>
        </div>
      </div>
      <div className={`${styles.float} ${styles.floatC}`} aria-hidden="true">
        <span>
          <span className={styles.floatKicker}>Automation</span>
          <strong>Remind me 2 days before due</strong>
          <span>Recipe on this board</span>
        </span>
      </div>
    </div>
  );
}

function KanbanVignette() {
  const columns = [
    ["To do", ["Scope SSO handoff", "Map workspace roles"]],
    ["In progress", ["Station briefing", "Automation rules"]],
    ["Done", ["Brand palettes"]],
  ] as const;
  return (
    <div className={`${styles.vignette} ${styles.kanban}`} aria-hidden="true">
      {columns.map(([title, cards]) => (
        <div key={title}>
          <p>{title}</p>
          {cards.map((card) => (
            <span key={card}>{card}</span>
          ))}
        </div>
      ))}
    </div>
  );
}

function RuleVignette() {
  return (
    <div className={styles.vignette} aria-hidden="true">
      {[
        ["Status changes", "Notify"],
        ["Due in 2 days", "Remind"],
        ["Item created", "Assign me"],
      ].map(([when, then]) => (
        <div key={when} className={styles.rule}>
          <span>{when}</span>
          <strong>{then}</strong>
        </div>
      ))}
    </div>
  );
}

function CalendarVignette() {
  return (
    <div className={`${styles.vignette} ${styles.cal}`} aria-hidden="true">
      {Array.from({ length: 28 }, (_, index) => (
        <i key={index} className={index === 4 || index === 11 || index === 18 ? styles.hot : undefined}>
          {index + 1}
        </i>
      ))}
    </div>
  );
}

function FeatureCard({
  icon: Icon,
  title,
  body,
  children,
}: {
  icon: typeof Rocket;
  title: string;
  body: string;
  children?: ReactNode;
}) {
  return (
    <article className={styles.card}>
      {children}
      {children ? null : (
        <div className={styles.icon} aria-hidden="true">
          <Icon size={18} />
        </div>
      )}
      <h3 className={styles.display}>{title}</h3>
      <p>{body}</p>
    </article>
  );
}

export function LandingPage() {
  return (
    <div className={styles.page}>
      <a href="#content" className={styles.skip}>
        Skip to content
      </a>
      <LandingNav />
      <main id="content">
        <section className={styles.hero}>
          <div className={styles.heroInner}>
            <p className={styles.kicker}>
              <span className={styles.dot} aria-hidden="true" />
              Part of the ARYX ecosystem
            </p>
            <h1 className={`${styles.display} ${styles.h1}`}>
              Project management
              <br />
              <span className={styles.grad}>in one orbit.</span>
            </h1>
            <p className={styles.lede}>
              Orbit puts Station, boards, inbox, calendar, and automations in one workspace, then
              shows the briefing, the due work, and the next place to go. Same sign-in as the rest
              of ARYX.
            </p>
            <div className={styles.actions}>
              <Link href="/signup" className={styles.primary}>
                Start free trial
                <Arrow />
              </Link>
              <a href="#workflow" className={styles.secondary}>
                See how it works
              </a>
            </div>
            <ul className={styles.proofs}>
              {PROOFS.map((item) => (
                <li key={item}>
                  <Check size={15} className={styles.check} aria-hidden="true" />
                  {item}
                </li>
              ))}
            </ul>
            <StationMock />
          </div>
        </section>

        <section className={styles.marquee} aria-label="Orbit surfaces">
          <p className={styles.srOnly}>Included surfaces: {MARQUEE.join(", ")}.</p>
          <div className={styles.marqueeTrack}>
            {[0, 1].map((copy) => (
              <div key={copy} className={styles.marqueeGroup} data-clone={copy === 1 ? "" : undefined} aria-hidden="true">
                {MARQUEE.map((item) => (
                  <span key={`${copy}-${item}`}>{item}</span>
                ))}
              </div>
            ))}
          </div>
        </section>

        <section id="problem" className={styles.section}>
          <div className={`${styles.wrap} ${styles.split}`}>
            <div>
              <p className={styles.kicker}>
                <span className={styles.dot} aria-hidden="true" />
                The problem
              </p>
              <h2 className={`${styles.display} ${styles.h2}`}>
                Project work shouldn&apos;t take <span className={styles.grad}>nine tabs.</span>
              </h2>
              <p className={styles.lede}>
                Boards in one tool, dates in another, owners in chat, and automations somewhere
                else. Every hand-off is where context gets lost. Orbit keeps the item and the next
                step in one workspace.
              </p>
            </div>
            <div className={styles.scatter}>
              {PROBLEM_CARDS.map((card) => (
                <article key={card.title} className={styles.scatterCard}>
                  <span>
                    <strong>{card.title}</strong>
                    <span>{card.detail}</span>
                  </span>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className={styles.section} style={{ paddingTop: 0 }}>
          <div className={styles.wrap}>
            <p className={styles.kicker}>
              <span className={styles.dot} aria-hidden="true" />
              What you get next
            </p>
            <h2 className={`${styles.display} ${styles.h2}`}>
              The next move is <span className={styles.grad}>already on the page.</span>
            </h2>
            <p className={styles.lede}>
              Orbit does not stop at a list of tasks. Station, My Work, and the dock point at the
              item that needs a person, then leave you in the place where you can update it.
            </p>
            <div className={styles.benefits} style={{ marginTop: 28 }}>
              {BENEFITS.map((benefit, index) => {
                const Icon = [Rocket, Bell, LayoutGrid, Zap][index] ?? Rocket;
                return (
                  <article key={benefit.title} className={styles.card}>
                    <div className={styles.icon} aria-hidden="true">
                      <Icon size={18} />
                    </div>
                    <h3 className={styles.display}>{benefit.title}</h3>
                    <p>{benefit.body}</p>
                  </article>
                );
              })}
            </div>
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <caption className={styles.srOnly}>The usual stack compared with Orbit</caption>
                <thead>
                  <tr>
                    <th scope="col">Area</th>
                    <th scope="col">The usual stack</th>
                    <th scope="col">With Orbit</th>
                  </tr>
                </thead>
                <tbody>
                  {COMPARE.map((row) => (
                    <tr key={row.area}>
                      <th scope="row" className={styles.area}>
                        {row.area}
                      </th>
                      <td data-label="The usual stack">{row.usual}</td>
                      <td data-label="With Orbit" className={styles.withOrbit}>
                        {row.orbit}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        <section id="workflow" className={styles.section}>
          <div className={`${styles.wrap} ${styles.split}`}>
            <div className={styles.sticky}>
              <p className={styles.kicker}>
                <span className={styles.dot} aria-hidden="true" />
                How it works
              </p>
              <h2 className={`${styles.display} ${styles.h2}`}>
                One loop. <span className={styles.grad}>Four steps.</span>
              </h2>
              <p className={styles.lede}>
                From the morning briefing to the hand-off, the item stays in the same workspace.
                Nobody re-types the owner, the date, or the status into another tool.
              </p>
            </div>
            <ol className={styles.steps}>
              {STEPS.map((step) => (
                <li key={step.n} className={styles.step}>
                  <span className={styles.stepNo}>{step.n}</span>
                  <h3 className={styles.display}>{step.title}</h3>
                  <p>{step.summary}</p>
                  <ul className={styles.points}>
                    {step.points.map((point) => (
                      <li key={point}>
                        <Check size={15} className={styles.check} aria-hidden="true" />
                        <span>{point}</span>
                      </li>
                    ))}
                  </ul>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section id="product" className={styles.section}>
          <div className={`${styles.wrap} ${styles.center}`}>
            <p className={styles.kicker}>
              <span className={styles.dot} aria-hidden="true" />
              Product
            </p>
            <h2 className={`${styles.display} ${styles.h2}`}>
              Everything the team opens. <span className={styles.grad}>Nothing bolted on after.</span>
            </h2>
            <p className={styles.lede}>
              The surfaces operators use every day, designed as one workspace from the start.
            </p>
          </div>
          <div className={`${styles.wrap} ${styles.bento}`}>
            <FeatureCard
              icon={Rocket}
              title="Station"
              body="A personal command center: briefings, due work, mentions, and the links your role needs."
            >
              <div className={styles.vignette} aria-hidden="true">
                <p className={styles.eyebrow}>Morning briefing</p>
                <div className={styles.rows}>
                  {["4 items due today", "2 mentions in Enroll launch", "Automation ran at 06:00"].map((item) => (
                    <div key={item} className={styles.miniRow}>
                      {item}
                    </div>
                  ))}
                </div>
              </div>
            </FeatureCard>
            <div className={styles.stack}>
              <FeatureCard
                icon={LayoutGrid}
                title="Command Dock"
                body="Jump to boards, inbox, calendar, and automations. Quick Add, search, Focus, and the assistant stay on the page."
              >
                <div className={styles.dockStrip} aria-hidden="true">
                  {["Station", "Quick Add", "Inbox", "Search", "Focus"].map((item) => (
                    <span key={item}>{item}</span>
                  ))}
                </div>
              </FeatureCard>
              <FeatureCard
                icon={Inbox}
                title="Inbox and mentions"
                body="Assignments and @mentions land in one stream. Open the item, or mark the notice read, and the Station count stays honest."
              />
            </div>
            <div className={styles.wide}>
              <FeatureCard
                icon={LayoutGrid}
                title="Boards"
                body="Kanban, table, calendar, timeline, chart, and workload on the same items. Filters and sorts can be saved as a view."
              >
                <KanbanVignette />
              </FeatureCard>
              <FeatureCard
                icon={Workflow}
                title="Automations"
                body="Status, due date, create, assignee, and mention can notify, assign, move, set a column, or comment. History shows each run."
              >
                <RuleVignette />
              </FeatureCard>
            </div>
            <div className={styles.thirds}>
              <FeatureCard
                icon={Calendar}
                title="Calendar"
                body="Workspace dates across boards. Changing a date here updates the board row."
              >
                <CalendarVignette />
              </FeatureCard>
              <FeatureCard
                icon={Check}
                title="My Work"
                body="Items assigned to you, across workspaces, sliced into Today, Overdue, Upcoming, Completed, and Mentioned."
              />
              <FeatureCard
                icon={FileText}
                title="Forms, docs, and templates"
                body="A public form creates a board item. Docs live beside the work. Templates start a board with columns and groups already set."
              />
            </div>
            <div className={styles.thirds}>
              <FeatureCard
                icon={MessagesSquare}
                title="Messages"
                body="Channels for the discussion, with presence so you can see who is online. Owners and decisions stay on the item."
              />
              <FeatureCard
                icon={Sparkles}
                title="AI Copilot"
                body="The Orbit assistant can summarize a board or draft a briefing. Sending a message or mail waits until a person confirms."
              />
              <FeatureCard
                icon={Zap}
                title="Quicklinks and broadcasts"
                body="Pin the tools a role uses. They show on Station and in the dock. Admins can publish a broadcast that stays up until it is acknowledged."
              />
            </div>
          </div>
        </section>

        <section className={styles.section}>
          <div className={styles.wrap}>
            <p className={styles.kicker}>
              <span className={styles.dot} aria-hidden="true" />
              Under the hood
            </p>
            <h2 className={`${styles.display} ${styles.h2}`}>
              The engineering <span className={styles.grad}>behind the workspace.</span>
            </h2>
            <p className={styles.lede}>
              Writes are checked against the workspace before automations and webhooks run. Station,
              notifications, and presence stay on that same tenant.
            </p>
            <div className={styles.hub} aria-hidden="true">
              <ul className={styles.hubList}>
                {["Boards", "Inbox", "Calendar", "Forms"].map((item) => (
                  <li key={item} className={styles.hubPill}>
                    {item}
                  </li>
                ))}
              </ul>
              <div className={styles.core}>
                <span>
                  <strong>Orbit</strong>
                  <span>tenant-checked</span>
                </span>
              </div>
              <ul className={styles.hubList}>
                {["Station", "My Work", "Automations", "Webhooks"].map((item) => (
                  <li key={item} className={styles.hubPill}>
                    {item}
                  </li>
                ))}
              </ul>
            </div>
            <p className={styles.srOnly}>
              Boards, inbox, calendar, and forms feed Orbit. Orbit then updates Station, My Work,
              automations, and webhooks.
            </p>
            <div className={styles.security} style={{ marginTop: 16 }}>
              {[
                ["Checked before it runs", "A workspace action requires an active member. Automations and outbound webhooks run after that check."],
                ["Realtime on the same tenant", "Notification and presence channels are scoped to the signed-in person and the workspace they are in."],
                ["Rules with a record", "Due-date rules are picked up on a schedule. History keeps the runs so a rule can be debugged."],
                ["Private in the database", "Row-level security walls workspace data off. People only see workspaces they belong to."],
              ].map(([title, body]) => (
                <article key={title} className={styles.card}>
                  <h3 className={styles.display}>{title}</h3>
                  <p>{body}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section id="workspaces" className={styles.section}>
          <div className={`${styles.wrap} ${styles.split}`}>
            <div>
              <p className={styles.kicker}>
                <span className={styles.dot} aria-hidden="true" />
                Workspaces
              </p>
              <h2 className={`${styles.display} ${styles.h2}`}>
                Built for the <span className={styles.grad}>whole operator team.</span>
              </h2>
              <p className={styles.lede}>
                One login. A Station for each person. Shared boards that do not leak into the next
                workspace.
              </p>
              <div className={styles.teamList} style={{ marginTop: 22 }}>
                {TEAM_POINTS.map((point) => (
                  <article key={point.title}>
                    <h3 className={styles.display}>{point.title}</h3>
                    <p className={styles.point}>{point.body}</p>
                  </article>
                ))}
              </div>
            </div>
            <div className={styles.card}>
              <p className={styles.eyebrow}>Role stations</p>
              <div className={styles.roleList}>
                {ROLES.map((role) => (
                  <div key={role.name} className={styles.roleRow}>
                    <span className={styles.roleMark} aria-hidden="true">
                      {role.name.slice(0, 1)}
                    </span>
                    <span>
                      <strong>{role.name}</strong>
                      <span>{role.detail}</span>
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section className={styles.section}>
          <div className={`${styles.wrap} ${styles.center}`}>
            <p className={styles.kicker}>
              <span className={styles.dot} aria-hidden="true" />
              Integrations
            </p>
            <h2 className={`${styles.display} ${styles.h2}`}>
              Sits with the <span className={styles.grad}>rest of ARYX.</span>
            </h2>
            <p className={styles.lede}>
              Shared identity at accounts.aryx.pro. Connect a signals endpoint when a queue should
              show live counts, and send workspace events out through webhooks.
            </p>
            <div className={styles.pillGroups}>
              {INTEGRATION_GROUPS.map((group) => (
                <div key={group.label}>
                  <p className={styles.pillLabel}>{group.label}</p>
                  <ul className={styles.pills}>
                    {group.items.map((item) => (
                      <li key={item} className={styles.pill}>
                        {item}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className={styles.section}>
          <div className={styles.wrap}>
            <p className={styles.kicker}>
              <span className={styles.dot} aria-hidden="true" />
              Security
            </p>
            <h2 className={`${styles.display} ${styles.h2}`}>
              Built to keep work <span className={styles.grad}>in the workspace.</span>
            </h2>
            <div className={styles.thirds} style={{ marginTop: 28 }}>
              {SECURITY.map((item, index) => {
                const Icon = [Shield, Lock, FileText][index] ?? Shield;
                return (
                  <article key={item.title} className={styles.card}>
                    <div className={styles.icon} aria-hidden="true">
                      <Icon size={18} />
                    </div>
                    <h3 className={styles.display}>{item.title}</h3>
                    <p>{item.body}</p>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        <section id="pricing" className={styles.section}>
          <div className={`${styles.wrap} ${styles.center}`}>
            <p className={styles.kicker}>
              <span className={styles.dot} aria-hidden="true" />
              Pricing
            </p>
            <h2 className={`${styles.display} ${styles.h2}`}>Simple, seat-based pricing</h2>
            <p className={styles.lede}>Distribution scales with people. Orbit does too.</p>
          </div>
          <div className={`${styles.wrap} ${styles.plans}`} style={{ marginTop: 36 }}>
            {PLANS.map((plan) => {
              const className = `${styles.plan} ${plan.highlighted ? styles.planHot : ""}`;
              const ctaClass = plan.highlighted ? styles.planCtaHot : styles.planCta;
              const cta = plan.external ? (
                <a href={plan.href} className={ctaClass}>
                  {plan.cta}
                </a>
              ) : (
                <Link href={plan.href} className={ctaClass}>
                  {plan.cta}
                </Link>
              );
              return (
                <article key={plan.name} className={className}>
                  {plan.highlighted ? <div className={styles.badge}>Most popular</div> : null}
                  <h3 className={styles.display}>{plan.name}</h3>
                  <p>{plan.desc}</p>
                  <p className={`${styles.display} ${styles.price}`}>
                    {plan.price}
                    {plan.period ? <span>{plan.period}</span> : null}
                  </p>
                  <ul>
                    {plan.features.map((feature) => (
                      <li key={feature}>
                        <Check size={16} className={styles.check} aria-hidden="true" />
                        <span>{feature}</span>
                      </li>
                    ))}
                  </ul>
                  {cta}
                </article>
              );
            })}
          </div>
        </section>

        <section id="faq" className={styles.section}>
          <div className={`${styles.wrap} ${styles.faqGrid}`}>
            <div>
              <p className={styles.kicker}>
                <span className={styles.dot} aria-hidden="true" />
                FAQ
              </p>
              <h2 className={`${styles.display} ${styles.h2}`}>
                Questions, <span className={styles.grad}>answered.</span>
              </h2>
              <p className={styles.lede}>
                Anything else lives with the team that runs ARYX. Start a trial, or talk to sales.
              </p>
            </div>
            <LandingFaq />
          </div>
        </section>

        <section className={styles.ctaSection}>
          <div className={styles.cta}>
            <h2 className={styles.display}>
              The work, <span className={styles.grad}>in one orbit.</span>
            </h2>
            <p className={styles.lede}>
              Stand up Station, invite the team, and keep project work on the same identity as the
              rest of ARYX.
            </p>
            <div className={styles.actions}>
              <Link href="/signup" className={styles.primary}>
                Start free trial
                <Arrow />
              </Link>
              <a href={ARYX_BRAND.legal.contact} className={styles.secondary}>
                Talk to sales <ArrowUpRight size={16} aria-hidden="true" />
              </a>
            </div>
          </div>
        </section>
      </main>

      <footer className={styles.footer}>
        <div className={styles.footerGrid}>
          <div>
            <AryxLogo size="sm" variant="light" />
            <p className={styles.lede} style={{ marginTop: 12 }}>
              {ARYX_BRAND.productName}. Station, boards, and automations for operators. Part of the
              ARYX platform.
            </p>
          </div>
          <div>
            <h2>Product</h2>
            <ul>
              <li><a href="#product">Product</a></li>
              <li><a href="#workflow">How it works</a></li>
              <li><a href="#pricing">Pricing</a></li>
              <li><a href="#faq">FAQ</a></li>
            </ul>
          </div>
          <div>
            <h2>ARYX</h2>
            <ul>
              <li><a href={ARYX_BRAND.marketingUrl}>aryx.pro</a></li>
              {ECOSYSTEM.map((item) => (
                <li key={item.name}>
                  <a href={item.href}>{item.name.replace("ARYX ", "")}</a>
                </li>
              ))}
              <li><a href="https://support.aryx.pro">Support</a></li>
            </ul>
          </div>
          <div>
            <h2>Legal</h2>
            <ul>
              <li><a href={ARYX_BRAND.legal.privacy}>Privacy</a></li>
              <li><a href={ARYX_BRAND.legal.terms}>Terms</a></li>
              <li><a href={ARYX_BRAND.legal.contact}>Contact</a></li>
              <li><Link href="/login">Sign in</Link></li>
            </ul>
          </div>
        </div>
        <p className={styles.fine}>
          © {new Date().getFullYear()} {ARYX_BRAND.copyright}. All rights reserved.
        </p>
      </footer>
    </div>
  );
}
