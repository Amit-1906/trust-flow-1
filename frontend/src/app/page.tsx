import Link from "next/link";
import {
  ArrowRight,
  Cpu,
  Dna,
  Radar,
  Shield,
  ShieldAlert,
  Sparkles,
  Zap,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DnaJourney } from "@/components/landing/dna-journey";

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-[#080D18] text-[#F1F5FC]">
      {/* Top Navigation */}
      <header className="sticky top-0 z-40 border-b border-white/[0.08] bg-[#080D18]/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-[#35D6F2] to-[#8875FF] text-[#080D18]">
              <Shield className="h-4 w-4 stroke-[2.5]" />
            </div>
            <span className="text-sm font-bold tracking-wider">
              TRUSTFLOW <span className="text-[#35D6F2]">X</span>
            </span>
          </Link>

          <nav className="hidden md:flex items-center gap-6 text-xs font-medium text-[#94A3B8]">
            <a href="#problem" className="hover:text-[#F1F5FC] transition-colors">
              The Problem
            </a>
            <a href="#project-dna" className="hover:text-[#F1F5FC] transition-colors">
              Project DNA
            </a>
            <a href="#capabilities" className="hover:text-[#F1F5FC] transition-colors">
              Capabilities
            </a>
            <a href="#how-it-works" className="hover:text-[#F1F5FC] transition-colors">
              How It Works
            </a>
          </nav>

          <div className="flex items-center gap-3">
            <Link href="/dashboard">
              <Button size="sm">
                Explore Intelligence
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden pt-16 pb-20 sm:pt-24 sm:pb-28">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(53,214,242,0.08),transparent_55%)]" />
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 relative">
          <div className="mx-auto max-w-3xl text-center">
            <Badge variant="cyan" className="mb-5">
              <Sparkles className="h-3 w-3" />
              AI-Powered Project Reliability Intelligence Platform
            </Badge>

            <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-[#F1F5FC] leading-[1.12]">
              Every Project Has a Breaking Point.{" "}
              <span className="text-[#35D6F2]">We Find It Before You Do.</span>
            </h1>

            <p className="mt-5 text-base sm:text-lg text-[#94A3B8] leading-relaxed">
              TRUSTFLOW X learns how projects behave, predicts when collaboration
              is at risk and turns early warnings into intelligent recovery
              actions.
            </p>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
              <Link href="/dashboard">
                <Button size="lg">
                  Explore Intelligence
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <a href="#project-dna">
                <Button variant="secondary" size="lg">
                  Discover Project DNA
                </Button>
              </a>
            </div>
          </div>

          <div className="mt-14">
            <DnaJourney />
          </div>
        </div>
      </section>

      {/* 1. The Problem */}
      <section id="problem" className="border-t border-white/[0.06] bg-[#0D1424]/50 py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <Badge variant="purple" className="mb-3">01 / The Problem</Badge>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">
              Projects rarely fail overnight. They erode silently.
            </h2>
            <p className="mt-3 text-sm sm:text-base text-[#94A3B8]">
              Traditional trackers only report status after a deadline is already
              missed. TRUSTFLOW X targets the root operational breakdowns that
              derail freelance and distributed delivery.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {[
              {
                title: "Freelancer Abandonment",
                desc: "Sudden drops in commit cadence and communication go unnoticed until delivery stalls.",
              },
              {
                title: "Missed Deadlines",
                desc: "Micro-delays in PR reviews and milestone handoffs compound into critical schedule slips.",
              },
              {
                title: "Client Payment Delays",
                desc: "Invoice approval friction and unclear acceptance criteria create cashflow bottlenecks.",
              },
              {
                title: "Project Disputes",
                desc: "Lack of objective behavioral evidence turns scope disagreements into costly escalations.",
              },
              {
                title: "Unverified Submissions",
                desc: "Deliverables marked complete without verifiable proof of quality or completeness.",
              },
              {
                title: "Collaboration Breakdowns",
                desc: "Response latency drift signals disengagement weeks before a contract is terminated.",
              },
            ].map((item) => (
              <Card key={item.title} className="bg-[#111C30]/70">
                <CardHeader>
                  <ShieldAlert className="h-4 w-4 text-rose-400 mb-1" />
                  <CardTitle>{item.title}</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-xs text-[#94A3B8] leading-relaxed">
                    {item.desc}
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* 2. Intelligence Approach & 3. Project DNA */}
      <section id="project-dna" className="border-t border-white/[0.06] py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-2 gap-10 items-center">
          <div>
            <Badge variant="cyan" className="mb-3">02 & 03 / Project DNA</Badge>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">
              Behavioral Fingerprinting for Every Individual Project
            </h2>
            <p className="mt-4 text-sm sm:text-base text-[#94A3B8] leading-relaxed">
              Every project has its own rhythm. Our intelligence approach
              establishes a dynamic <strong className="text-[#F1F5FC]">Project DNA</strong>{" "}
              baseline—learning normal commit frequency, communication
              turnaround, and milestone velocity—so abnormal deviations surface
              early.
            </p>
            <div className="mt-6 grid grid-cols-2 gap-4">
              <div className="rounded-xl border border-white/[0.08] bg-[#111C30]/60 p-4">
                <Dna className="h-5 w-5 text-[#35D6F2] mb-2" />
                <p className="text-xs font-semibold">Adaptive Baselines</p>
                <p className="mt-1 text-[11px] text-[#94A3B8]">
                  Calibrated per project rather than rigid global thresholds.
                </p>
              </div>
              <div className="rounded-xl border border-white/[0.08] bg-[#111C30]/60 p-4">
                <Radar className="h-5 w-5 text-[#8875FF] mb-2" />
                <p className="text-xs font-semibold">Early Drift Signals</p>
                <p className="mt-1 text-[11px] text-[#94A3B8]">
                  Detects subtle engagement shifts before milestones slip.
                </p>
              </div>
            </div>
          </div>

          <Card className="p-6 bg-[#0D1424] border-white/10">
            <div className="flex items-center justify-between mb-4">
              <span className="text-xs font-semibold text-[#F1F5FC]">
                DNA Baseline vs. Deviation (Conceptual)
              </span>
              <Badge variant="cyan">Simulated</Badge>
            </div>
            <div className="space-y-3">
              {[
                { label: "Commit Cadence", value: "92%", status: "Normal" },
                { label: "PR Review Turnaround", value: "68%", status: "Drifting" },
                { label: "Client Approval Velocity", value: "41%", status: "At Risk" },
              ].map((row) => (
                <div
                  key={row.label}
                  className="rounded-lg border border-white/[0.06] bg-[#111C30] p-3"
                >
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="text-[#F1F5FC]">{row.label}</span>
                    <span className="font-mono text-[#35D6F2]">{row.value}</span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-white/5 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#35D6F2] to-[#8875FF]"
                      style={{ width: row.value }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </section>

      {/* 4, 5, 6. Capabilities: Failure Radar, Digital Twin, Autonomous Recovery */}
      <section id="capabilities" className="border-t border-white/[0.06] bg-[#0D1424]/50 py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <Badge variant="purple" className="mb-3">Core Intelligence Modules</Badge>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">
              From Early Warning to Guided Recovery
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <Card>
              <CardHeader>
                <Radar className="h-5 w-5 text-[#35D6F2] mb-2" />
                <CardTitle>Predictive Failure Radar</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-xs text-[#94A3B8] leading-relaxed">
                  Continuously scores active projects for schedule, payment, and
                  abandonment risk—surfacing clear, explainable warning
                  indicators.
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <Cpu className="h-5 w-5 text-[#8875FF] mb-2" />
                <CardTitle>Project Digital Twin</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-xs text-[#94A3B8] leading-relaxed">
                  A live structural replica of milestones, dependencies, and
                  stakeholder interactions to simulate recovery scenarios before
                  acting.
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <Zap className="h-5 w-5 text-[#35D6F2] mb-2" />
                <CardTitle>Autonomous Recovery</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-xs text-[#94A3B8] leading-relaxed">
                  Generates structured recovery playbooks—milestone splits,
                  escrow checkpoints, and mediation prompts—to restore momentum.
                </p>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* 7. How TRUSTFLOW X Works */}
      <section id="how-it-works" className="border-t border-white/[0.06] py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <Badge variant="cyan" className="mb-3">07 / Architecture</Badge>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">
              How TRUSTFLOW X Works
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            {[
              {
                step: "01",
                title: "Connect Signals",
                desc: "Ingests project milestones, repository cadence, and communication metadata.",
              },
              {
                step: "02",
                title: "Map Project DNA",
                desc: "Learns the unique behavioral baseline of each client-freelancer engagement.",
              },
              {
                step: "03",
                title: "Detect Deviations",
                desc: "Flags abnormal drops in velocity or approval latency on the Failure Radar.",
              },
              {
                step: "04",
                title: "Execute Recovery",
                desc: "Triggers structured rescue workflows and financial protection checkpoints.",
              },
            ].map((item) => (
              <div
                key={item.step}
                className="rounded-xl border border-white/[0.08] bg-[#111C30]/60 p-5"
              >
                <span className="text-xs font-mono font-bold text-[#35D6F2]">
                  {item.step}
                </span>
                <h3 className="mt-2 text-sm font-semibold text-[#F1F5FC]">
                  {item.title}
                </h3>
                <p className="mt-1.5 text-xs text-[#94A3B8] leading-relaxed">
                  {item.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 8. Final CTA */}
      <section className="border-t border-white/[0.06] bg-[#0D1424] py-16">
        <div className="mx-auto max-w-4xl px-4 text-center">
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">
            Ready to inspect the Intelligence Command Center?
          </h2>
          <p className="mt-3 text-sm text-[#94A3B8]">
            Explore the Part 1 foundation with simulated demonstration data.
          </p>
          <div className="mt-7 flex justify-center gap-4">
            <Link href="/dashboard">
              <Button size="lg">
                Launch Command Center
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
