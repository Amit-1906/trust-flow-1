"use client";

import React, { useState } from "react";
import { MessageSquare, Send, Sparkles, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useAuth } from "@/components/auth/auth-provider";
import { createClient } from "@/lib/supabase/client";
import { isPublicTestMode } from "@/lib/public-test-mode";

interface Message {
  role: "user" | "assistant";
  text: string;
  isEstimate?: boolean;
}

const SUGGESTIONS = [
  "Why is my project at risk?",
  "What changed in my Project DNA?",
  "What should I do next?",
  "Summarize my project history",
];

export function TrustflowAiAssistant() {
  const { profile } = useAuth();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<Message[]>([
    {
      role: "assistant",
      text: "Hello. I am the TRUSTFLOW X Intelligence Assistant. Ask about your authorized projects, Project DNA, risks, or recovery next steps.",
    },
  ]);

  async function handleSend(queryText?: string) {
    const q = (queryText ?? input).trim();
    if (!q) return;

    setMessages((prev) => [...prev, { role: "user", text: q }]);
    if (!queryText) setInput("");

    const supabase = createClient();
    if (!supabase || (!profile && !isPublicTestMode())) {
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          text: "Sign in with a configured Supabase workspace so I can retrieve your authorized project records.",
        },
      ]);
      return;
    }

    const { data: projects } = await supabase
      .from("projects")
      .select("id, title, status, budget, currency")
      .order("created_at", { ascending: false })
      .limit(1);

    const project = projects?.[0];
    if (!project) {
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          text: "You do not have any authorized projects yet. Create or join a project first.",
        },
      ]);
      return;
    }

    const [{ data: events }, { data: milestones }] = await Promise.all([
      supabase.from("project_events").select("*").eq("project_id", project.id),
      supabase.from("milestones").select("*").eq("project_id", project.id),
    ]);

    const evList = events || [];
    const msList = milestones || [];
    const overdue = msList.filter((m: { status: string }) => m.status === "Overdue");
    const lower = q.toLowerCase();

    let answer = `Summary for '${project.title}': ${evList.length} recorded event(s), ${msList.length} milestone(s), and ${overdue.length} overdue milestone(s).`;
    if (lower.includes("dna") || lower.includes("change")) {
      answer =
        evList.length < 5
          ? `Project DNA for '${project.title}' is currently 'Building Project DNA' (${evList.length}/5 minimum events analyzed).`
          : `Project DNA for '${project.title}' is active with ${evList.length} recorded event(s). Inspect the Project DNA page for dimension comparisons.`;
    } else if (lower.includes("risk") || lower.includes("delay") || lower.includes("block")) {
      answer =
        overdue.length > 0
          ? `Provisional warning for '${project.title}': ${overdue.length} milestone(s) are overdue. Review Failure Radar for details.`
          : `No overdue milestones detected for '${project.title}' across ${evList.length} recorded event(s).`;
    } else if (lower.includes("next") || lower.includes("recovery")) {
      answer =
        overdue.length > 0
          ? `Recommended next step: open Autonomous Recovery Center to review a structured status check-in (requires human approval).`
          : `Recommended next step: continue submitting deliverables and recording milestone approvals in '${project.title}'.`;
    }

    setMessages((prev) => [
      ...prev,
      { role: "assistant", text: answer, isEstimate: true },
    ]);
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="fixed bottom-5 right-5 z-40 flex items-center gap-2 rounded-full border border-[#35D6F2]/40 bg-[#0D1424] px-4 py-2.5 text-xs font-semibold text-[#35D6F2] shadow-2xl hover:bg-[#111C30] transition-colors cursor-pointer"
      >
        <Sparkles className="h-4 w-4" />
        TRUSTFLOW AI
      </button>

      {open && (
        <div className="fixed bottom-20 right-5 z-50 w-[360px] max-w-[calc(100vw-2rem)] rounded-2xl border border-white/15 bg-[#0D1424] shadow-2xl flex flex-col overflow-hidden">
          <div className="flex items-center justify-between border-b border-white/[0.08] px-4 py-3">
            <div className="flex items-center gap-2">
              <MessageSquare className="h-4 w-4 text-[#35D6F2]" />
              <span className="text-xs font-semibold text-[#F1F5FC]">
                TRUSTFLOW AI Assistant
              </span>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="text-[#94A3B8] hover:text-[#F1F5FC] cursor-pointer"
              aria-label="Close assistant"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="p-3 space-y-2.5 max-h-72 overflow-y-auto text-xs">
            {messages.map((m, i) => (
              <div
                key={i}
                className={`rounded-lg p-2.5 ${
                  m.role === "user"
                    ? "bg-[#35D6F2]/15 text-[#F1F5FC] ml-6"
                    : "bg-[#111C30] text-[#94A3B8] mr-6"
                }`}
              >
                <p>{m.text}</p>
                {m.isEstimate && (
                  <Badge variant="cyan" className="mt-1.5">
                    Evidence-Based Estimate
                  </Badge>
                )}
              </div>
            ))}
          </div>

          <div className="px-3 pb-2 flex flex-wrap gap-1.5">
            {SUGGESTIONS.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => handleSend(s)}
                className="rounded-md border border-white/10 bg-[#111C30] px-2 py-1 text-[10px] text-[#94A3B8] hover:text-[#35D6F2] cursor-pointer"
              >
                {s}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            className="flex items-center gap-2 border-t border-white/[0.08] p-2.5"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about your project..."
              className="flex-1 rounded-lg border border-white/10 bg-[#111C30] px-3 py-1.5 text-xs text-[#F1F5FC] focus:outline-none"
            />
            <Button type="submit" size="sm">
              <Send className="h-3.5 w-3.5" />
            </Button>
          </form>
        </div>
      )}
    </>
  );
}
