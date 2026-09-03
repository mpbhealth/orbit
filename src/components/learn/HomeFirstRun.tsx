"use client";

import { useState } from "react";
import Link from "next/link";
import { Rocket, Sparkles } from "lucide-react";
import { CreateWorkspaceDialog } from "@/components/layout/create-workspace-dialog";
import { Button } from "@/components/ui/button";

export function HomeFirstRun() {
  const [open, setOpen] = useState(false);

  return (
    <div className="flex h-full items-center justify-center relative overflow-hidden">
      <div className="absolute inset-0 orbit-aurora opacity-50" />
      <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-primary/10 rounded-full blur-3xl" />
      <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-secondary/10 rounded-full blur-3xl" />

      <div className="relative text-center max-w-lg px-6">
        <div className="inline-flex items-center justify-center w-20 h-20 rounded-2xl bg-gradient-to-br from-primary/20 to-secondary/20 border border-primary/30 mb-6">
          <Rocket className="w-10 h-10 text-primary" />
        </div>

        <h1 className="text-3xl font-bold text-foreground mb-3">
          Welcome to{" "}
          <span className="text-transparent bg-clip-text bg-gradient-to-br from-primary to-secondary">
            ARYX Orbit
          </span>
        </h1>

        <p className="text-lg text-muted-foreground mb-2">
          Your first-run walkthrough starts with a workspace.
        </p>
        <p className="text-muted-foreground/80 mb-8">
          Create one, pick a Station role, take the welcome tour, then open a board row.
        </p>

        <div className="flex flex-col items-center gap-4">
          <Button size="lg" onClick={() => setOpen(true)} data-testid="first-run-create-workspace">
            Create your first workspace
          </Button>
          <div className="flex items-center gap-2 text-sm text-primary">
            <Sparkles className="w-4 h-4" />
            <span>Role pick → Station tour → open a board row → Learn</span>
          </div>
          <Link href="/learn" className="text-sm font-medium text-primary hover:underline">
            Or browse the Learning Center first
          </Link>
        </div>
      </div>

      <CreateWorkspaceDialog open={open} onOpenChange={setOpen} />
    </div>
  );
}
