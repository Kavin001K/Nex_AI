import type { LucideIcon } from "lucide-react";
import {
  ArrowRight,
  Bot,
  CircleDashed,
  Compass,
  Gauge,
  Layers,
  Play,
  ShieldCheck,
  Sparkles,
  Workflow,
} from "lucide-react";

type Feature = {
  title: string;
  description: string;
  icon: LucideIcon;
  accent: string;
};

const navItems = ["Platform", "Studio", "Pricing", "Stories"];

const features: Feature[] = [
  {
    title: "Adaptive AI Orchestration",
    description:
      "Connect models, prompts, and tools into one adaptive flow that responds to user behavior in real time.",
    icon: Bot,
    accent: "from-[#2de1c2]/45",
  },
  {
    title: "Signal-Rich Dashboards",
    description:
      "Track health, usage, and business outcomes from one clean lens built for fast product decisions.",
    icon: Gauge,
    accent: "from-[#ff8a5b]/45",
  },
  {
    title: "Composable Workspaces",
    description:
      "Ship isolated environments for product, support, and operations while sharing core intelligence layers.",
    icon: Layers,
    accent: "from-[#65b1ff]/45",
  },
  {
    title: "Guardrails and Governance",
    description:
      "Enforce policy rules, audit model behavior, and keep every automation aligned to compliance requirements.",
    icon: ShieldCheck,
    accent: "from-[#ffd35d]/40",
  },
];

const steps = [
  {
    title: "Map",
    description: "Model customer intent, business rules, and data signals in a visual AI canvas.",
    icon: Compass,
  },
  {
    title: "Compose",
    description: "Chain copilots, integrations, and retrieval logic with reusable building blocks.",
    icon: Workflow,
  },
  {
    title: "Launch",
    description: "Deploy secure experiences with one click and monitor outcomes live.",
    icon: Sparkles,
  },
];

const metrics = [
  { label: "Faster launches", value: "3.7x" },
  { label: "Automation coverage", value: "82%" },
  { label: "Avg. CSAT uplift", value: "+31" },
];

function BrandMark() {
  return (
    <span className="brand-mark" aria-hidden>
      <svg viewBox="0 0 80 80" role="img" aria-label="Nex AI logo">
        <defs>
          <linearGradient id="brandGradient" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#37e7c6" />
            <stop offset="55%" stopColor="#65b1ff" />
            <stop offset="100%" stopColor="#ff8a5b" />
          </linearGradient>
        </defs>
        <rect x="6" y="6" width="68" height="68" rx="21" fill="url(#brandGradient)" />
        <path
          d="M20 54V26l20 20 20-20v28"
          fill="none"
          stroke="#04111f"
          strokeWidth="7"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="40" cy="40" r="5" fill="#04111f" />
      </svg>
    </span>
  );
}

export default function Home() {
  return (
    <div className="relative min-h-screen overflow-x-clip bg-[var(--page-bg)] text-[var(--text-primary)]">
      <div className="atmosphere-layer" aria-hidden />
      <div className="grain-overlay" aria-hidden />

      <header className="sticky top-4 z-30 mx-auto w-[min(1100px,92%)] rounded-full border border-white/15 bg-[rgba(5,15,28,0.75)] px-3 backdrop-blur-xl md:px-6">
        <nav className="flex items-center justify-between py-3">
          <a className="inline-flex items-center gap-3" href="#top">
            <BrandMark />
            <span className="text-sm font-semibold tracking-[0.2em] text-white/90">NEX AI</span>
          </a>

          <ul className="hidden items-center gap-6 text-sm text-white/78 md:flex">
            {navItems.map((item) => (
              <li key={item}>
                <a className="story-link" href="#features">
                  {item}
                </a>
              </li>
            ))}
          </ul>

          <div className="flex items-center gap-2">
            <button className="hidden rounded-full border border-white/25 px-4 py-2 text-sm text-white/85 transition hover:border-white/45 hover:text-white md:inline-flex">
              Log In
            </button>
            <button className="inline-flex items-center gap-2 rounded-full bg-[var(--cta)] px-4 py-2 text-sm font-semibold text-[var(--cta-ink)] transition hover:translate-y-[-1px] hover:brightness-95">
              Start Free
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </nav>
      </header>

      <main id="top" className="mx-auto w-[min(1100px,92%)] py-12 md:py-16">
        <section className="grid gap-10 pb-16 pt-8 md:grid-cols-[1.05fr_0.95fr] md:items-center">
          <div className="space-y-7 animate-rise">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/8 px-3 py-1 text-xs font-medium tracking-[0.1em] text-white/85">
              <CircleDashed className="h-3.5 w-3.5" />
              AI SYSTEMS, REIMAGINED
            </div>
            <h1 className="text-4xl leading-[1.05] font-semibold text-white md:text-6xl">
              Design a <span className="accent-word">future-proof</span> AI home for your team.
            </h1>
            <p className="max-w-xl text-base leading-7 text-[var(--text-muted)] md:text-lg">
              Nex AI helps teams architect, launch, and scale intelligent experiences without losing speed,
              creativity, or control.
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <button className="inline-flex items-center gap-2 rounded-full bg-[var(--cta)] px-5 py-3 font-semibold text-[var(--cta-ink)] transition hover:translate-y-[-1px] hover:brightness-95">
                Build your first flow
                <ArrowRight className="h-4 w-4" />
              </button>
              <button className="inline-flex items-center gap-2 rounded-full border border-white/25 px-5 py-3 text-sm font-medium text-white/90 transition hover:border-white/50">
                <Play className="h-4 w-4" />
                Watch product tour
              </button>
            </div>
            <div className="flex flex-wrap gap-3 pt-2 text-sm text-white/80">
              <span className="chip">No-code orchestration</span>
              <span className="chip">Enterprise-safe by default</span>
              <span className="chip">Realtime observability</span>
            </div>
          </div>

          <div className="relative animate-rise-delayed">
            <div className="hero-grid">
              <article className="hero-panel hero-panel-main">
                <p className="hero-kicker">Live Agent</p>
                <h2>Customer Resolution Copilot</h2>
                <p>Deflect repetitive requests while escalating high-risk cases with full context in seconds.</p>
                <div className="hero-meter">
                  <span>Reliability</span>
                  <div>
                    <strong>99.3%</strong>
                    <small>last 30 days</small>
                  </div>
                </div>
              </article>

              <article className="hero-panel">
                <p className="hero-kicker">Signal Feed</p>
                <ul>
                  <li>Billing inquiries down 44%</li>
                  <li>Handoff latency: 620ms</li>
                  <li>Top intent: Renewal strategy</li>
                </ul>
              </article>

              <article className="hero-panel">
                <p className="hero-kicker">Shared Knowledge</p>
                <p>12 synced sources with smart freshness scoring.</p>
              </article>
            </div>
          </div>
        </section>

        <section id="features" className="space-y-5 py-8">
          <div className="flex items-end justify-between gap-4">
            <h2 className="text-2xl font-semibold text-white md:text-3xl">Everything needed to run an AI-native product</h2>
            <a className="hidden text-sm font-medium text-[var(--text-muted)] transition hover:text-white md:inline" href="#top">
              Explore all capabilities
            </a>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {features.map(({ title, description, icon: Icon, accent }) => (
              <article key={title} className="feature-card">
                <div className={`feature-glow bg-gradient-to-br ${accent} to-transparent`} aria-hidden />
                <div className="feature-icon-wrap">
                  <Icon className="h-5 w-5" />
                </div>
                <h3>{title}</h3>
                <p>{description}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="grid gap-5 py-14 md:grid-cols-3">
          {steps.map(({ title, description, icon: Icon }, index) => (
            <article key={title} className="process-card">
              <div className="process-count">0{index + 1}</div>
              <Icon className="h-5 w-5 text-[var(--teal)]" />
              <h3>{title}</h3>
              <p>{description}</p>
            </article>
          ))}
        </section>

        <section className="grid gap-6 rounded-3xl border border-white/12 bg-white/6 p-6 md:grid-cols-[1.1fr_0.9fr] md:p-8">
          <div className="space-y-4">
            <p className="text-xs tracking-[0.18em] text-white/70">BUILT FOR HIGH-OUTPUT TEAMS</p>
            <h2 className="text-3xl font-semibold text-white md:text-4xl">
              Move from prototype to production without rebuilding the stack.
            </h2>
            <p className="text-base leading-7 text-[var(--text-muted)]">
              Teams use Nex AI to merge experimentation and delivery into one calm operating system.
              Engineering gets control, design keeps expression, and operations gets measurable outcomes.
            </p>
          </div>

          <div className="grid gap-3 sm:grid-cols-3 md:grid-cols-1">
            {metrics.map(({ label, value }) => (
              <article key={label} className="stat-tile">
                <p>{label}</p>
                <strong>{value}</strong>
              </article>
            ))}
          </div>
        </section>

        <section className="mt-14 rounded-3xl border border-white/12 bg-gradient-to-r from-[#35e0bf]/20 via-white/8 to-[#ff8a5b]/20 p-8 text-center">
          <p className="mx-auto max-w-2xl text-2xl leading-snug font-medium text-white">
            &ldquo;Nex AI gave us the first platform that feels technical enough for engineering and expressive
            enough for product teams.&rdquo;
          </p>
          <p className="mt-4 text-sm text-white/78">Avery Lee, VP Product at Northline</p>
        </section>
      </main>

      <footer className="mx-auto mb-8 mt-8 w-[min(1100px,92%)] rounded-2xl border border-white/12 bg-white/5 p-5 text-sm text-white/70 md:flex md:items-center md:justify-between">
        <p>© {new Date().getFullYear()} Nex AI. Intelligent systems for modern teams.</p>
        <a className="story-link mt-3 inline-block md:mt-0" href="#top">
          Back to top
        </a>
      </footer>
    </div>
  );
}
