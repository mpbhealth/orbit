"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { motion, useInView, useScroll } from "framer-motion";
import {
  ArrowRight,
  ArrowUpRight,
  Bell,
  Calendar,
  Check,
  FolderKanban,
  Inbox,
  LayoutGrid,
  Link2,
  Lock,
  Play,
  Rocket,
  Shield,
  Sparkles,
  Users,
  Workflow,
  Zap,
} from "lucide-react";
import { AryxLogo } from "@/components/brand/aryx-logo";
import { ARYX_BRAND } from "@/lib/aryx-brand";

function ParticleNetwork() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const resize = () => {
      canvas.width = canvas.offsetWidth * window.devicePixelRatio;
      canvas.height = canvas.offsetHeight * window.devicePixelRatio;
      ctx.setTransform(window.devicePixelRatio, 0, 0, window.devicePixelRatio, 0, 0);
    };
    resize();
    window.addEventListener("resize", resize);

    const particles: { x: number; y: number; vx: number; vy: number; size: number; alpha: number }[] = [];
    for (let i = 0; i < 60; i++) {
      particles.push({
        x: Math.random() * canvas.offsetWidth,
        y: Math.random() * canvas.offsetHeight,
        vx: (Math.random() - 0.5) * 0.4,
        vy: (Math.random() - 0.5) * 0.4,
        size: Math.random() * 2 + 0.5,
        alpha: Math.random() * 0.5 + 0.1,
      });
    }

    let id = 0;
    const animate = () => {
      ctx.clearRect(0, 0, canvas.offsetWidth, canvas.offsetHeight);
      for (const p of particles) {
        p.x += p.vx;
        p.y += p.vy;
        if (p.x < 0) p.x = canvas.offsetWidth;
        if (p.x > canvas.offsetWidth) p.x = 0;
        if (p.y < 0) p.y = canvas.offsetHeight;
        if (p.y > canvas.offsetHeight) p.y = 0;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255,122,0,${p.alpha})`;
        ctx.fill();
      }
      for (let i = 0; i < particles.length; i++) {
        for (let j = i + 1; j < particles.length; j++) {
          const dx = particles[i].x - particles[j].x;
          const dy = particles[i].y - particles[j].y;
          const dist = Math.sqrt(dx * dx + dy * dy);
          if (dist < 140) {
            ctx.beginPath();
            ctx.moveTo(particles[i].x, particles[i].y);
            ctx.lineTo(particles[j].x, particles[j].y);
            ctx.strokeStyle = `rgba(255,90,31,${0.12 * (1 - dist / 140)})`;
            ctx.lineWidth = 0.5;
            ctx.stroke();
          }
        }
      }
      id = requestAnimationFrame(animate);
    };
    animate();

    return () => {
      window.removeEventListener("resize", resize);
      cancelAnimationFrame(id);
    };
  }, []);

  return <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" style={{ opacity: 0.7 }} />;
}

function Section({
  children,
  className = "",
  id,
}: {
  children: React.ReactNode;
  className?: string;
  id?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const isInView = useInView(ref, { once: true, margin: "-80px" });
  return (
    <motion.section
      id={id}
      ref={ref}
      initial={{ opacity: 0, y: 40 }}
      animate={isInView ? { opacity: 1, y: 0 } : {}}
      transition={{ duration: 0.7, ease: "easeOut" }}
      className={className}
    >
      {children}
    </motion.section>
  );
}

function AnimatedNumber({ target, suffix = "" }: { target: number; suffix?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const isInView = useInView(ref, { once: true });
  const [value, setValue] = useState(0);

  useEffect(() => {
    if (!isInView) return;
    let start = 0;
    const step = target / 40;
    const interval = setInterval(() => {
      start += step;
      if (start >= target) {
        setValue(target);
        clearInterval(interval);
      } else {
        setValue(Math.floor(start));
      }
    }, 30);
    return () => clearInterval(interval);
  }, [isInView, target]);

  return (
    <span ref={ref}>
      {value.toLocaleString()}
      {suffix}
    </span>
  );
}

function DashboardPreview() {
  const [activeTab, setActiveTab] = useState(0);
  const tabs = ["Station", "Boards", "Inbox"];

  useEffect(() => {
    const timer = setInterval(() => setActiveTab((p) => (p + 1) % tabs.length), 4000);
    return () => clearInterval(timer);
  }, [tabs.length]);

  return (
    <div className="relative w-full max-w-4xl mx-auto">
      <div className="absolute -inset-4 bg-gradient-to-r from-[#FF5A1F]/20 via-[#FF7A00]/20 to-[#FFC300]/20 rounded-3xl blur-2xl" />
      <div className="relative bg-[#111111] rounded-2xl border border-white/10 shadow-2xl overflow-hidden">
        <div className="flex items-center gap-2 px-4 py-3 bg-[#1A1A1A] border-b border-white/10">
          <div className="flex gap-1.5">
            <div className="w-3 h-3 rounded-full bg-red-500/80" />
            <div className="w-3 h-3 rounded-full bg-yellow-500/80" />
            <div className="w-3 h-3 rounded-full bg-green-500/80" />
          </div>
          <div className="flex-1 flex justify-center">
            <div className="bg-white/5 rounded-lg px-4 py-1 text-xs text-zinc-400 flex items-center gap-2">
              <Lock size={10} />
              orbit.aryx.pro/station
            </div>
          </div>
        </div>

        <div className="flex min-h-[380px] sm:min-h-[420px]">
          <div className="w-48 bg-[#141414] border-r border-white/5 py-4 px-3 hidden sm:block">
            <div className="mb-6 px-1">
              <AryxLogo size="sm" variant="light" />
            </div>
            {["Station", "My Work", "Boards", "Inbox", "Calendar"].map((item, i) => (
              <div
                key={item}
                className={`px-3 py-2 rounded-lg text-xs mb-1 ${
                  i === activeTab ? "bg-[#FF5A1F]/15 text-white" : "text-zinc-500"
                }`}
              >
                {item}
              </div>
            ))}
          </div>
          <div className="flex-1 p-5 sm:p-6">
            <div className="flex items-center justify-between mb-5">
              <div>
                <p className="text-xs uppercase tracking-widest text-[#FF7A00] mb-1">Good morning</p>
                <h3 className="text-lg font-semibold text-white">Station is ready</h3>
              </div>
              <div className="flex gap-1.5">
                {tabs.map((tab, i) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setActiveTab(i)}
                    className={`text-[11px] px-2.5 py-1 rounded-full ${
                      i === activeTab ? "bg-[#FF7A00] text-white" : "bg-white/5 text-zinc-400"
                    }`}
                  >
                    {tab}
                  </button>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
              {[
                { label: "Open work", value: "18" },
                { label: "In review", value: "6" },
                { label: "Automations", value: "12" },
                { label: "Due today", value: "4" },
              ].map((stat) => (
                <div key={stat.label} className="rounded-xl bg-white/[0.03] border border-white/10 p-3">
                  <p className="text-xl font-semibold text-white">{stat.value}</p>
                  <p className="text-[11px] text-zinc-500 mt-0.5">{stat.label}</p>
                </div>
              ))}
            </div>
            <div className="space-y-2">
              {["Board standup brief", "Enrollment launch checklist", "Advisor rollout"].map((row, i) => (
                <div key={row} className="flex items-center justify-between rounded-xl bg-white/[0.03] border border-white/5 px-3 py-2.5">
                  <span className="text-sm text-zinc-200">{row}</span>
                  <span className="text-[11px] text-zinc-500">{i === 0 ? "Now" : `${i + 1}h`}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function BoardPreview() {
  const columns = [
    { title: "To Do", cards: ["Scope SSO handoff", "Map workspace roles"] },
    { title: "In Progress", cards: ["Station briefing", "Automation rules"] },
    { title: "Done", cards: ["Brand palettes", "Domain cutover"] },
  ];
  return (
    <div className="relative bg-[#111111] rounded-2xl border border-white/10 overflow-hidden">
      <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between">
        <span className="text-sm text-white font-medium">Launch board</span>
        <span className="text-[11px] text-zinc-500">Board · Timeline · Calendar</span>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-4">
        {columns.map((col) => (
          <div key={col.title} className="rounded-xl bg-white/[0.03] border border-white/5 p-3">
            <p className="text-xs text-zinc-400 mb-3">{col.title}</p>
            {col.cards.map((card) => (
              <div key={card} className="mb-2 last:mb-0 rounded-lg bg-[#1A1A1A] border border-white/10 px-3 py-2 text-sm text-zinc-200">
                {card}
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

function StationPreview() {
  return (
    <div className="relative bg-[#111111] rounded-2xl border border-white/10 overflow-hidden p-5 min-h-[240px]">
      <p className="text-xs uppercase tracking-widest text-[#FF7A00] mb-2">Station</p>
      <p className="text-white font-semibold mb-4">Morning briefing</p>
      <div className="space-y-2">
        {["4 items due today", "2 mentions in Enroll launch", "Automation ran at 06:00"].map((item) => (
          <div key={item} className="flex items-center gap-2 text-sm text-zinc-300">
            <span className="w-1.5 h-1.5 rounded-full bg-[#FF7A00]" />
            {item}
          </div>
        ))}
      </div>
    </div>
  );
}

function DockPreview() {
  return (
    <div className="relative bg-[#111111] rounded-2xl border border-white/10 overflow-hidden p-5 min-h-[240px] flex flex-col justify-between">
      <div>
        <p className="text-xs uppercase tracking-widest text-[#FFC300] mb-2">Command Dock</p>
        <p className="text-white font-semibold mb-4">Jump anywhere without leaving the page</p>
      </div>
      <div className="flex flex-wrap gap-2">
        {["Boards", "Inbox", "Calendar", "Automations"].map((item) => (
          <span key={item} className="px-3 py-1.5 rounded-full bg-white/5 border border-white/10 text-xs text-zinc-300">
            {item}
          </span>
        ))}
      </div>
    </div>
  );
}

const CORE_FEATURES = [
  {
    icon: Rocket,
    title: "Station",
    description: "The first screen every morning — briefings, workload, and the work that actually needs you.",
  },
  {
    icon: FolderKanban,
    title: "Boards",
    description: "Kanban, table, and calendar views on the same work. Custom fields, statuses, and owners.",
  },
  {
    icon: Workflow,
    title: "Automations",
    description: "Due-date reminders, status moves, and workspace routines that run without a standup.",
  },
  {
    icon: Sparkles,
    title: "AI Copilot",
    description: "Summarize a board, draft a briefing, or ask what slipped — with confirmation before writes.",
  },
  {
    icon: Users,
    title: "Realtime collaboration",
    description: "Comments, presence, and mentions so the same person is never re-keyed across tools.",
  },
  {
    icon: Inbox,
    title: "Inbox",
    description: "Notifications, assignments, and @mentions in one stream instead of five chat threads.",
  },
];

const BUILT_IN = [
  { icon: Shield, label: "Workspace RBAC", desc: "Roles and memberships gated in the database, not the UI" },
  { icon: Bell, label: "Notifications", desc: "In-app inbox for assignments, mentions, and due work" },
  { icon: Calendar, label: "Calendar", desc: "See the same items on a timeline without a second product" },
  { icon: Link2, label: "Quicklinks", desc: "Galaxy shortcuts to the tools your role actually uses" },
  { icon: Lock, label: "Audit trail", desc: "Who changed what, and when — exportable, not editable" },
  { icon: LayoutGrid, label: "Multi-workspace", desc: "Switch orgs and teams without losing your station" },
];

const PLANS = [
  {
    name: "Starter",
    price: "$29",
    period: "/seat/month",
    desc: "For small teams getting boards and Station live",
    features: ["Up to 8 seats", "Boards and Station", "Inbox and calendar", "Basic automations", "Email support"],
    cta: "Start free trial",
    highlighted: false,
    href: "/signup",
  },
  {
    name: "Professional",
    price: "$79",
    period: "/seat/month",
    desc: "For operators who need the full command surface",
    features: [
      "Unlimited seats",
      "AI Copilot",
      "Advanced automations",
      "Quicklinks and role packs",
      "Realtime collaboration",
      "Priority support",
    ],
    cta: "Start free trial",
    highlighted: true,
    href: "/signup",
  },
  {
    name: "Enterprise",
    price: "Custom",
    period: "",
    desc: "For organizations that already run on ARYX",
    features: [
      "Everything in Professional",
      "SSO and audit exports",
      "Dedicated onboarding",
      "Workspace provisioning",
      "BAA available",
    ],
    cta: "Talk to sales",
    highlighted: false,
    href: ARYX_BRAND.legal.contact,
  },
];

export function LandingPage() {
  const { scrollYProgress } = useScroll();
  const [navOpacity, setNavOpacity] = useState(0);

  useEffect(() => {
    return scrollYProgress.on("change", (v) => setNavOpacity(Math.min(1, v * 20)));
  }, [scrollYProgress]);

  return (
    <div className="min-h-screen bg-[#0B0B0D] text-white overflow-x-hidden">
      <motion.nav
        className="fixed top-0 inset-x-0 z-50 border-b transition-colors"
        style={{
          backgroundColor: `rgba(11,11,13,${navOpacity * 0.95})`,
          borderColor: `rgba(255,255,255,${navOpacity * 0.08})`,
          backdropFilter: `blur(${navOpacity * 12}px)`,
        }}
      >
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center min-w-0" aria-label="ARYX Orbit home">
            <AryxLogo size="sm" variant="light" priority />
          </Link>
          <div className="hidden md:flex items-center gap-8 text-sm text-zinc-400">
            <a href="#features" className="hover:text-white transition-colors">Features</a>
            <a href="#platform" className="hover:text-white transition-colors">Platform</a>
            <a href="#ecosystem" className="hover:text-white transition-colors">Ecosystem</a>
            <a href="#pricing" className="hover:text-white transition-colors">Pricing</a>
          </div>
          <div className="flex items-center gap-3">
            <Link href="/login" className="text-sm text-zinc-300 hover:text-white transition-colors hidden sm:block">
              Sign In
            </Link>
            <Link
              href="/signup"
              className="bg-gradient-to-r from-[#FF5A1F] via-[#FF7A00] to-[#FFC300] hover:brightness-105 text-white text-sm font-medium px-4 py-2 rounded-full transition-all shadow-lg shadow-[#FF5A1F]/20 flex items-center gap-1.5"
            >
              Get Started <ArrowRight size={14} />
            </Link>
          </div>
        </div>
      </motion.nav>

      <section className="relative min-h-[100dvh] flex items-center overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-[#0B0B0D] via-[#0D0D0D] to-[#0B0B0D]" />
        <ParticleNetwork />
        <div className="absolute top-1/4 left-1/5 w-[500px] h-[500px] bg-[#FF5A1F]/10 rounded-full blur-[120px]" />
        <div className="absolute bottom-1/4 right-1/5 w-[400px] h-[400px] bg-[#FFC300]/10 rounded-full blur-[100px]" />

        <div className="relative z-10 max-w-7xl mx-auto px-6 pt-28 pb-16 w-full">
          <div className="text-center mb-14">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="inline-flex items-center gap-2 bg-[#FF5A1F]/10 border border-[#FF5A1F]/20 rounded-full px-4 py-1.5 mb-6"
            >
              <Sparkles size={14} className="text-[#FF7A00]" />
              <span className="text-[#FFC300] text-sm font-medium">Part of the ARYX ecosystem</span>
            </motion.div>
            <motion.h1
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.15 }}
              className="font-display text-5xl sm:text-6xl lg:text-7xl font-bold leading-tight mb-6"
            >
              Project Management
              <br />
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#FF5A1F] via-[#FF7A00] to-[#FFC300]">
                Built for operators
              </span>
            </motion.h1>
            <motion.p
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3 }}
              className="text-xl text-zinc-400 max-w-2xl mx-auto mb-10"
            >
              Station, boards, automations, and realtime collaboration in one workspace.
              ARYX Orbit is the command surface for the work that actually ships.
            </motion.p>
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.45 }}
              className="flex flex-col sm:flex-row items-center justify-center gap-4"
            >
              <Link
                href="/signup"
                className="group bg-gradient-to-r from-[#FF5A1F] via-[#FF7A00] to-[#FFC300] hover:brightness-105 text-white font-semibold px-8 py-3.5 rounded-full shadow-xl shadow-[#FF5A1F]/25 flex items-center gap-2 text-lg"
              >
                Start free trial
                <ArrowRight size={18} className="group-hover:translate-x-0.5 transition-transform" />
              </Link>
              <a
                href="#platform"
                className="flex items-center gap-2 text-zinc-300 hover:text-white font-medium px-6 py-3.5 rounded-xl border border-white/10 hover:border-white/20"
              >
                <Play size={16} /> See it in action
              </a>
            </motion.div>
          </div>
          <motion.div initial={{ opacity: 0, y: 60 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.6, duration: 0.8 }}>
            <DashboardPreview />
          </motion.div>
        </div>
      </section>

      <Section className="py-16 border-y border-white/5">
        <div className="max-w-7xl mx-auto px-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8 text-center">
            {[
              { value: 1, suffix: "", label: "Command station" },
              { value: 4, suffix: "", label: "Board views" },
              { value: 12, suffix: "+", label: "Automation types" },
              { value: 100, suffix: "%", label: "Realtime" },
            ].map((stat) => (
              <div key={stat.label}>
                <p className="text-3xl md:text-4xl font-bold text-white">
                  <AnimatedNumber target={stat.value} suffix={stat.suffix} />
                </p>
                <p className="text-zinc-400 text-sm mt-1">{stat.label}</p>
              </div>
            ))}
          </div>
        </div>
      </Section>

      <Section id="features" className="py-24">
        <div className="max-w-7xl mx-auto px-6">
          <div className="text-center mb-16">
            <span className="text-[#FF7A00] text-sm font-medium uppercase tracking-wider">Features</span>
            <h2 className="font-display text-4xl md:text-5xl font-bold mt-3 mb-4">Everything the team actually uses</h2>
            <p className="text-zinc-400 text-lg max-w-2xl mx-auto">
              From the morning briefing to the last status move — Orbit covers the project lifecycle without a second tool.
            </p>
          </div>
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {CORE_FEATURES.map((feature, i) => (
              <motion.div
                key={feature.title}
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "-40px" }}
                transition={{ delay: i * 0.08, duration: 0.5 }}
                className="group relative bg-[#111111]/80 rounded-2xl p-6 border border-white/10 hover:border-white/20 transition-all hover:-translate-y-1"
              >
                <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-[#FF5A1F] to-[#FFC300] flex items-center justify-center mb-4">
                  <feature.icon size={22} className="text-white" />
                </div>
                <h3 className="text-xl font-semibold text-white mb-2">{feature.title}</h3>
                <p className="text-zinc-400 text-sm leading-relaxed">{feature.description}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </Section>

      <Section id="platform" className="py-24 bg-gradient-to-b from-[#0B0B0D] via-[#111111]/50 to-[#0B0B0D]">
        <div className="max-w-7xl mx-auto px-6">
          <div className="text-center mb-16">
            <span className="text-[#FFC300] text-sm font-medium uppercase tracking-wider">Platform</span>
            <h2 className="font-display text-4xl md:text-5xl font-bold mt-3 mb-4">See what&apos;s inside</h2>
            <p className="text-zinc-400 text-lg max-w-2xl mx-auto">
              The surfaces your team will open every day — Station, boards, and the command dock.
            </p>
          </div>
          <div className="grid lg:grid-cols-2 gap-8 mb-10">
            <div>
              <h3 className="text-2xl font-bold mb-2">Station</h3>
              <p className="text-zinc-400 mb-6">
                A personal command center: briefings, due work, mentions, and the links your role needs.
              </p>
              <StationPreview />
            </div>
            <div>
              <h3 className="text-2xl font-bold mb-2">Command Dock</h3>
              <p className="text-zinc-400 mb-6">
                Jump to boards, inbox, calendar, and automations without losing context.
              </p>
              <DockPreview />
            </div>
          </div>
          <div>
            <h3 className="text-2xl font-bold mb-2 text-center">Boards</h3>
            <p className="text-zinc-400 mb-6 text-center max-w-xl mx-auto">
              Kanban, table, and calendar on the same items. No separate project tool.
            </p>
            <BoardPreview />
          </div>
        </div>
      </Section>

      <Section className="py-24">
        <div className="max-w-7xl mx-auto px-6">
          <div className="text-center mb-14">
            <span className="text-emerald-400 text-sm font-medium uppercase tracking-wider">And there&apos;s more</span>
            <h2 className="font-display text-4xl md:text-5xl font-bold mt-3 mb-4">Built-in, not bolted on</h2>
            <p className="text-zinc-400 text-lg max-w-2xl mx-auto">
              Access, notifications, and audit ship with the product.
            </p>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {BUILT_IN.map((f, i) => (
              <motion.div
                key={f.label}
                initial={{ opacity: 0, scale: 0.95 }}
                whileInView={{ opacity: 1, scale: 1 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.04 }}
                className="bg-[#111111]/60 rounded-xl p-4 border border-white/10 hover:border-white/20"
              >
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-lg bg-white/5 flex items-center justify-center flex-shrink-0">
                    <f.icon size={16} className="text-[#FF7A00]" />
                  </div>
                  <div>
                    <p className="text-white font-medium text-sm">{f.label}</p>
                    <p className="text-zinc-500 text-xs mt-0.5">{f.desc}</p>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </Section>

      <Section id="ecosystem" className="py-24">
        <div className="max-w-7xl mx-auto px-6">
          <div className="text-center mb-14">
            <span className="text-[#FF7A00] text-sm font-medium uppercase tracking-wider">Ecosystem</span>
            <h2 className="font-display text-4xl md:text-5xl font-bold mt-3 mb-4">
              Part of{" "}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#FF5A1F] to-[#FFC300]">ARYX</span>
            </h2>
            <p className="text-zinc-400 text-lg max-w-2xl mx-auto">
              One identity family. Orbit sits beside CRM, EnrollFlow, and AdvisorIQ — not in a different universe.
            </p>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 max-w-5xl mx-auto">
            {ARYX_BRAND.ecosystem.map((item, i) => (
              <motion.a
                key={item.name}
                href={item.href}
                target="_blank"
                rel="noopener noreferrer"
                initial={{ opacity: 0, scale: 0.95 }}
                whileInView={{ opacity: 1, scale: 1 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.06 }}
                className="bg-[#111111]/70 rounded-xl p-5 border border-white/10 hover:border-[#FF7A00]/40 text-center"
              >
                <p className="text-white font-medium text-sm">{item.name}</p>
                <p className="text-zinc-500 text-xs mt-1">{item.desc}</p>
              </motion.a>
            ))}
          </div>
          <div className="flex items-center justify-center gap-6 text-sm text-zinc-500 mt-10">
            <span className="flex items-center gap-1.5"><Check size={14} className="text-emerald-400" /> Shared brand</span>
            <span className="flex items-center gap-1.5"><Check size={14} className="text-emerald-400" /> Operator-grade</span>
            <span className="flex items-center gap-1.5"><Check size={14} className="text-emerald-400" /> Tenant-scoped</span>
          </div>
        </div>
      </Section>

      <Section id="pricing" className="py-24">
        <div className="max-w-7xl mx-auto px-6">
          <div className="text-center mb-14">
            <span className="text-[#FFC300] text-sm font-medium uppercase tracking-wider">Pricing</span>
            <h2 className="font-display text-4xl md:text-5xl font-bold mt-3 mb-4">Simple, seat-based pricing</h2>
            <p className="text-zinc-400 text-lg max-w-2xl mx-auto">
              Distribution scales with people. Orbit does too.
            </p>
          </div>
          <div className="grid md:grid-cols-3 gap-6 max-w-5xl mx-auto">
            {PLANS.map((plan) => (
              <motion.div
                key={plan.name}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                className={`relative rounded-2xl p-6 border ${
                  plan.highlighted
                    ? "bg-gradient-to-b from-[#FF5A1F]/10 to-[#111111] border-[#FF7A00]/40 shadow-xl shadow-[#FF5A1F]/10"
                    : "bg-[#111111]/70 border-white/10"
                }`}
              >
                {plan.highlighted && (
                  <div className="absolute -top-3 left-1/2 -translate-x-1/2 bg-gradient-to-r from-[#FF5A1F] via-[#FF7A00] to-[#FFC300] text-white text-xs font-medium px-3 py-1 rounded-full">
                    Most popular
                  </div>
                )}
                <h3 className="text-xl font-bold text-white mb-1">{plan.name}</h3>
                <p className="text-zinc-400 text-sm mb-4">{plan.desc}</p>
                <div className="mb-6">
                  <span className="text-4xl font-bold text-white">{plan.price}</span>
                  <span className="text-zinc-400 text-sm">{plan.period}</span>
                </div>
                <ul className="space-y-2.5 mb-8">
                  {plan.features.map((f) => (
                    <li key={f} className="flex items-start gap-2 text-sm text-zinc-300">
                      <Check size={16} className="text-emerald-400 mt-0.5 flex-shrink-0" />
                      {f}
                    </li>
                  ))}
                </ul>
                <Link
                  href={plan.href}
                  className={`block text-center py-3 rounded-xl font-medium ${
                    plan.highlighted
                      ? "bg-gradient-to-r from-[#FF5A1F] via-[#FF7A00] to-[#FFC300] text-white"
                      : "bg-white/5 text-white border border-white/10"
                  }`}
                >
                  {plan.cta}
                </Link>
              </motion.div>
            ))}
          </div>
        </div>
      </Section>

      <Section className="py-24">
        <div className="max-w-4xl mx-auto px-6 text-center">
          <div className="relative">
            <div className="absolute inset-0 bg-gradient-to-r from-[#FF5A1F]/10 via-[#FF7A00]/10 to-[#FFC300]/10 rounded-3xl blur-3xl" />
            <div className="relative bg-[#111111]/70 rounded-3xl border border-white/10 p-12 md:p-16">
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-[#FF5A1F] to-[#FFC300] flex items-center justify-center mx-auto mb-6">
                <Zap size={28} className="text-white" />
              </div>
              <h2 className="font-display text-3xl md:text-4xl font-bold mb-4">Ready to run the work?</h2>
              <p className="text-zinc-400 text-lg mb-8 max-w-xl mx-auto">
                Stand up Station, invite the team, and keep project work on the same identity as the rest of ARYX.
              </p>
              <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
                <Link
                  href="/signup"
                  className="group bg-gradient-to-r from-[#FF5A1F] via-[#FF7A00] to-[#FFC300] text-white font-semibold px-8 py-3.5 rounded-full flex items-center gap-2"
                >
                  Start your free trial
                  <ArrowRight size={18} />
                </Link>
                <a
                  href={ARYX_BRAND.legal.contact}
                  className="text-zinc-300 hover:text-white font-medium px-6 py-3.5 rounded-xl border border-white/10 flex items-center gap-2"
                >
                  Talk to sales <ArrowUpRight size={16} />
                </a>
              </div>
            </div>
          </div>
        </div>
      </Section>

      <footer className="border-t border-white/10 py-12 px-6">
        <div className="max-w-7xl mx-auto">
          <div className="grid md:grid-cols-4 gap-8 mb-12">
            <div>
              <div className="mb-4">
                <AryxLogo size="sm" variant="light" />
              </div>
              <p className="text-zinc-400 text-sm leading-relaxed">
                {ARYX_BRAND.productName}. Part of the ARYX platform.
              </p>
            </div>
            <div>
              <h4 className="text-white font-semibold text-sm mb-4">Product</h4>
              <ul className="space-y-2 text-sm text-zinc-400">
                <li><a href="#features" className="hover:text-white">Features</a></li>
                <li><a href="#platform" className="hover:text-white">Platform</a></li>
                <li><a href="#pricing" className="hover:text-white">Pricing</a></li>
                <li><a href="#ecosystem" className="hover:text-white">Ecosystem</a></li>
              </ul>
            </div>
            <div>
              <h4 className="text-white font-semibold text-sm mb-4">ARYX</h4>
              <ul className="space-y-2 text-sm text-zinc-400">
                <li><a href={ARYX_BRAND.marketingUrl} className="hover:text-white">aryx.pro</a></li>
                <li><a href="https://crm.aryx.pro" className="hover:text-white">CRM</a></li>
                <li><a href="https://support.aryx.pro" className="hover:text-white">Support</a></li>
              </ul>
            </div>
            <div>
              <h4 className="text-white font-semibold text-sm mb-4">Legal</h4>
              <ul className="space-y-2 text-sm text-zinc-400">
                <li><a href={ARYX_BRAND.legal.privacy} className="hover:text-white">Privacy</a></li>
                <li><a href={ARYX_BRAND.legal.terms} className="hover:text-white">Terms</a></li>
                <li><a href={ARYX_BRAND.legal.contact} className="hover:text-white">Contact</a></li>
              </ul>
            </div>
          </div>
          <div className="border-t border-white/10 pt-8 flex flex-col md:flex-row items-center justify-between gap-4">
            <p className="text-zinc-500 text-sm">
              © {new Date().getFullYear()} {ARYX_BRAND.copyright}. All rights reserved.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
