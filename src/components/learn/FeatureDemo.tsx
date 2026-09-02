"use client";

import { motion, useReducedMotion } from "framer-motion";
import { cn } from "@/lib/utils/cn";

const ease = [0.32, 0.72, 0, 1] as const;

function Frame({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-2xl border border-border bg-card p-4 min-h-[180px]",
        className
      )}
    >
      {children}
    </div>
  );
}

function Pill({
  delay,
  className,
  children,
}: {
  delay: number;
  className?: string;
  children?: React.ReactNode;
}) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      className={cn("rounded-lg bg-muted px-3 py-2 text-xs text-foreground", className)}
      animate={reduce ? undefined : { opacity: [0.45, 1, 0.45] }}
      transition={{ duration: 2.4, delay, repeat: Infinity, ease }}
    >
      {children}
    </motion.div>
  );
}

export function FeatureDemo({ demo }: { demo: string }) {
  const reduce = useReducedMotion();

  if (demo === "station") {
    return (
      <Frame>
        <div className="grid grid-cols-4 gap-2 mb-3">
          {["Overdue", "Today", "Approvals", "Mentions"].map((label, i) => (
            <Pill key={label} delay={i * 0.15} className="text-center font-semibold">
              {label}
            </Pill>
          ))}
        </div>
        <div className="grid grid-cols-3 gap-2">
          {["Alerts", "Queues", "My Work"].map((label, i) => (
            <div key={label} className="rounded-xl border border-border p-2 space-y-2">
              <p className="text-[10px] uppercase tracking-wider text-muted-foreground">{label}</p>
              <Pill delay={0.2 + i * 0.2}>Next item</Pill>
              <Pill delay={0.4 + i * 0.2}>Waiting</Pill>
            </div>
          ))}
        </div>
      </Frame>
    );
  }

  if (demo === "dock") {
    return (
      <Frame className="flex flex-col items-center justify-end">
        <motion.div
          className="flex items-center gap-2 rounded-full border border-border bg-muted px-4 py-2"
          animate={reduce ? undefined : { y: [8, 0, 8] }}
          transition={{ duration: 2.8, repeat: Infinity, ease }}
        >
          {["S", "+", "⌘K", "/"].map((item) => (
            <span
              key={item}
              className="flex h-8 w-8 items-center justify-center rounded-xl bg-background text-[10px] font-semibold"
            >
              {item}
            </span>
          ))}
        </motion.div>
      </Frame>
    );
  }

  if (demo === "welcome") {
    return (
      <Frame>
        <div className="grid grid-cols-3 gap-2">
          {["Station", "Boards", "My Work"].map((label, i) => (
            <div key={label} className="rounded-xl border border-border p-3 space-y-2">
              <p className="text-[10px] uppercase tracking-wider text-muted-foreground">{label}</p>
              <Pill delay={i * 0.15}>Your day</Pill>
              <Pill delay={0.2 + i * 0.15}>Shared work</Pill>
            </div>
          ))}
        </div>
      </Frame>
    );
  }

  if (demo === "workspace") {
    return (
      <Frame>
        <Pill delay={0} className="mb-2 font-semibold">New workspace</Pill>
        <div className="grid grid-cols-3 gap-2">
          {["Concierge", "Sales", "IT"].map((role, i) => (
            <Pill key={role} delay={0.15 + i * 0.12} className={i === 0 ? "bg-primary/20 text-primary" : ""}>
              {role}
            </Pill>
          ))}
        </div>
        <div className="mt-3">
          <Pill delay={0.6}>Invite teammates → Settings</Pill>
        </div>
      </Frame>
    );
  }

  if (demo === "item") {
    return (
      <Frame className="flex justify-end">
        <motion.div
          className="w-[70%] rounded-xl border border-border bg-background p-3 space-y-2"
          animate={reduce ? undefined : { x: [24, 0, 24] }}
          transition={{ duration: 3.2, repeat: Infinity, ease }}
        >
          <p className="text-xs font-semibold">Item drawer</p>
          <Pill delay={0.1}>Assignee · Due date</Pill>
          <Pill delay={0.25}>@mention in comments</Pill>
          <Pill delay={0.4}>Subitems</Pill>
        </motion.div>
      </Frame>
    );
  }

  if (demo === "boards" || demo === "views") {
    return (
      <Frame>
        <div className="mb-2 flex gap-2">
          {["Table", "Kanban", "Calendar"].map((label, i) => (
            <Pill key={label} delay={i * 0.12} className={i === 0 ? "bg-primary/20 text-primary" : ""}>
              {label}
            </Pill>
          ))}
        </div>
        <div className="space-y-2">
          {["Intake request", "Follow up", "Compliance review"].map((row, i) => (
            <motion.div
              key={row}
              className="flex items-center justify-between rounded-lg border border-border px-3 py-2 text-xs"
              animate={reduce ? undefined : { x: [0, 4, 0] }}
              transition={{ duration: 2.2, delay: i * 0.15, repeat: Infinity, ease }}
            >
              <span>{row}</span>
              <span className="text-muted-foreground">{i === 0 ? "Today" : "Open"}</span>
            </motion.div>
          ))}
        </div>
      </Frame>
    );
  }

  if (demo === "kanban") {
    return (
      <Frame>
        <div className="grid grid-cols-3 gap-2">
          {["Todo", "Doing", "Done"].map((col, i) => (
            <div key={col} className="rounded-xl bg-muted p-2 min-h-[120px]">
              <p className="text-[10px] uppercase text-muted-foreground mb-2">{col}</p>
              {i < 2 && (
                <motion.div
                  className="rounded-lg bg-card border border-border p-2 text-xs"
                  animate={reduce ? undefined : { y: i === 0 ? [0, 36, 0] : [0, -8, 0] }}
                  transition={{ duration: 3.2, repeat: Infinity, ease }}
                >
                  Card
                </motion.div>
              )}
            </div>
          ))}
        </div>
      </Frame>
    );
  }

  if (demo === "quickadd") {
    return (
      <Frame className="flex flex-col items-center justify-center">
        <Pill delay={0} className="mb-3">Press N</Pill>
        <motion.div
          className="w-56 rounded-xl border border-border p-3 space-y-2"
          animate={reduce ? undefined : { scale: [0.96, 1, 0.96] }}
          transition={{ duration: 2.6, repeat: Infinity, ease }}
        >
          <p className="text-xs font-semibold">Quick Add</p>
          <Pill delay={0.2}>Title the work</Pill>
          <Pill delay={0.4}>Pick a board</Pill>
        </motion.div>
      </Frame>
    );
  }

  if (demo === "focus") {
    return (
      <Frame>
        <p className="text-[10px] uppercase tracking-wider text-muted-foreground mb-2">Focus</p>
        <Pill delay={0} className="mb-2">Today</Pill>
        <Pill delay={0.2} className="bg-rose-500/15">One overdue item</Pill>
        <p className="text-xs text-muted-foreground mt-3">Pair with Station Deep Work to hide extra chrome.</p>
      </Frame>
    );
  }

  if (demo === "notifications") {
    return (
      <Frame>
        <Pill delay={0} className="mb-2">Bell · 3 unread</Pill>
        <Pill delay={0.15}>You were assigned Intake request</Pill>
        <div className="h-2" />
        <Pill delay={0.3}>@mention on Follow up</Pill>
      </Frame>
    );
  }

  if (demo === "calendar") {
    return (
      <Frame>
        <div className="grid grid-cols-7 gap-1">
          {Array.from({ length: 14 }, (_, i) => (
            <div key={i} className="aspect-square rounded-md border border-border p-1">
              {i === 3 || i === 8 ? (
                <Pill delay={i === 3 ? 0 : 0.3} className="h-full px-1 py-0.5 text-[9px]">Due</Pill>
              ) : (
                <span className="text-[9px] text-muted-foreground">{i + 1}</span>
              )}
            </div>
          ))}
        </div>
      </Frame>
    );
  }

  if (demo === "timeline") {
    return (
      <Frame>
        <div className="space-y-3">
          {["Kickoff", "Review", "Launch"].map((label, i) => (
            <div key={label} className="flex items-center gap-2">
              <span className="w-14 text-[10px] text-muted-foreground">{label}</span>
              <motion.div
                className="h-3 rounded-full bg-primary/40"
                style={{ width: `${40 + i * 18}%` }}
                animate={reduce ? undefined : { opacity: [0.5, 1, 0.5] }}
                transition={{ duration: 2.4, delay: i * 0.15, repeat: Infinity, ease }}
              />
            </div>
          ))}
        </div>
      </Frame>
    );
  }

  if (demo === "charts" || demo === "dashboard") {
    return (
      <Frame>
        <div className="grid grid-cols-3 gap-2 mb-3">
          {["12 overdue", "4 today", "18 open"].map((stat, i) => (
            <Pill key={stat} delay={i * 0.1} className="text-center font-semibold">{stat}</Pill>
          ))}
        </div>
        <div className="flex items-end gap-2 h-16 px-2">
          {[40, 70, 35, 90, 55].map((h, i) => (
            <motion.div
              key={i}
              className="flex-1 rounded-t bg-primary/35"
              animate={reduce ? undefined : { height: [`${h * 0.6}%`, `${h}%`, `${h * 0.6}%`] }}
              transition={{ duration: 2.4, delay: i * 0.08, repeat: Infinity, ease }}
            />
          ))}
        </div>
      </Frame>
    );
  }

  if (demo === "forms") {
    return (
      <Frame>
        <p className="text-xs font-semibold mb-2">Public intake</p>
        <Pill delay={0} className="mb-2">Name · Request type</Pill>
        <Pill delay={0.2}>Submit → new board item</Pill>
      </Frame>
    );
  }

  if (demo === "messages") {
    return (
      <Frame>
        <p className="text-[10px] uppercase text-muted-foreground mb-2">#general</p>
        <Pill delay={0} className="mb-2">Can you take the intake?</Pill>
        <Pill delay={0.25} className="ml-8">Moved to the board.</Pill>
      </Frame>
    );
  }

  if (demo === "automations") {
    return (
      <Frame>
        <Pill delay={0} className="mb-2">When status = Done</Pill>
        <p className="text-xs text-muted-foreground mb-2">then</p>
        <Pill delay={0.25}>Notify assignee · Comment</Pill>
      </Frame>
    );
  }

  if (demo === "announce" || demo === "settings" || demo === "tools" || demo === "integrations" || demo === "webhooks" || demo === "templates" || demo === "quicklinks") {
    return (
      <Frame>
        <p className="text-sm font-semibold capitalize">{demo}</p>
        <div className="mt-3 space-y-2">
          <Pill delay={0}>Open the page</Pill>
          <Pill delay={0.2}>Complete the step</Pill>
        </div>
      </Frame>
    );
  }

  if (demo === "mywork") {
    return (
      <Frame>
        <div className="flex gap-2 mb-3">
          {["All", "Today", "Overdue"].map((tab, i) => (
            <Pill key={tab} delay={i * 0.1} className={i === 2 ? "bg-rose-500/20 text-rose-200" : ""}>
              {tab}
            </Pill>
          ))}
        </div>
        <Pill delay={0.2}>Q4 compliance training</Pill>
        <div className="h-2" />
        <Pill delay={0.4}>Expense report approval</Pill>
      </Frame>
    );
  }

  return (
    <Frame>
      <motion.div
        className="h-full min-h-[148px] rounded-xl border border-border bg-muted/60 p-4"
        animate={reduce ? undefined : { opacity: [0.7, 1, 0.7] }}
        transition={{ duration: 2.6, repeat: Infinity, ease }}
      >
        <p className="text-sm font-semibold text-foreground capitalize">{demo.replace("-", " ")}</p>
        <p className="text-xs text-muted-foreground mt-2">
          Watch the motion, then try the same steps on the live page.
        </p>
        <div className="mt-4 grid grid-cols-2 gap-2">
          <Pill delay={0}>Step one</Pill>
          <Pill delay={0.2}>Step two</Pill>
        </div>
      </motion.div>
    </Frame>
  );
}
