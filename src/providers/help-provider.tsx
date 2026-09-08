"use client";

import { createContext, useCallback, useContext, useMemo, useState } from "react";
import {
  completeLesson as completeLessonAction,
  completeTour as completeTourAction,
  dismissTip as dismissTipAction,
  updateChecklist as updateChecklistAction,
} from "@/lib/actions/help";
import { firstMountedTip } from "@/lib/learn/tips";
import { EMPTY_HELP_STATE, type UserHelpState } from "@/lib/learn/types";
import { useWorkspace } from "@/providers/workspace-provider";

interface HelpContextValue {
  state: UserHelpState;
  startTourId: string | null;
  startTour: (tourId: string) => void;
  clearStartTour: () => void;
  completeLesson: (lessonId: string, version?: number) => Promise<void>;
  completeTour: (tourId: string, options?: { skipped?: boolean }) => Promise<void>;
  dismissTip: (tipId: string) => Promise<void>;
  updateChecklist: (itemId: string, done: boolean) => Promise<void>;
  isLessonComplete: (lessonId: string) => boolean;
  isLessonUpdated: (lessonId: string, version: number) => boolean;
  isTourComplete: (tourId: string) => boolean;
  isTipDismissed: (tipId: string) => boolean;
  isTipActive: (tipId: string) => boolean;
  registerTip: (tipId: string) => void;
  unregisterTip: (tipId: string) => void;
}

const HelpContext = createContext<HelpContextValue | undefined>(undefined);

export function HelpProvider({
  initialState,
  children,
}: {
  initialState: UserHelpState | null;
  children: React.ReactNode;
}) {
  const { currentWorkspace } = useWorkspace();
  const [state, setState] = useState<UserHelpState>(initialState ?? EMPTY_HELP_STATE);
  const [startTourId, setStartTourId] = useState<string | null>(null);
  const [mountedTips, setMountedTips] = useState<string[]>([]);

  const apply = useCallback((next: UserHelpState | null) => {
    if (next) setState(next);
  }, []);

  const registerTip = useCallback((tipId: string) => {
    setMountedTips((prev) => (prev.includes(tipId) ? prev : [...prev, tipId]));
  }, []);

  const unregisterTip = useCallback((tipId: string) => {
    setMountedTips((prev) => prev.filter((id) => id !== tipId));
  }, []);

  const dismissTip = useCallback(async (tipId: string) => {
    setState((prev) =>
      prev.dismissed_tips.includes(tipId)
        ? prev
        : { ...prev, dismissed_tips: [...prev.dismissed_tips, tipId] }
    );
    const next = await dismissTipAction(tipId);
    if (!next) return;
    setState((prev) => ({
      ...next,
      dismissed_tips: Array.from(new Set([...prev.dismissed_tips, ...next.dismissed_tips, tipId])),
    }));
  }, []);

  const value = useMemo<HelpContextValue>(
    () => ({
      state,
      startTourId,
      startTour: (tourId) => setStartTourId(tourId),
      clearStartTour: () => setStartTourId(null),
      completeLesson: async (lessonId, version = 1) => {
        apply(await completeLessonAction(lessonId, version, currentWorkspace?.id));
      },
      completeTour: async (tourId, options) => {
        apply(
          await completeTourAction(tourId, {
            skipped: options?.skipped,
            workspaceId: currentWorkspace?.id,
          })
        );
        setStartTourId(null);
      },
      dismissTip,
      registerTip,
      unregisterTip,
      updateChecklist: async (itemId, done) => {
        apply(await updateChecklistAction(itemId, done));
      },
      isLessonComplete: (lessonId) => state.completed_lessons.includes(lessonId),
      isLessonUpdated: (lessonId, version) => {
        const stored = state.completed_lesson_versions[lessonId];
        return stored !== undefined && stored < version;
      },
      isTourComplete: (tourId) => state.completed_tours.includes(tourId),
      isTipDismissed: (tipId) => state.dismissed_tips.includes(tipId),
      isTipActive: (tipId) => firstMountedTip(mountedTips, state.dismissed_tips) === tipId,
    }),
    [apply, currentWorkspace?.id, dismissTip, mountedTips, registerTip, startTourId, state, unregisterTip]
  );

  return <HelpContext.Provider value={value}>{children}</HelpContext.Provider>;
}

export function useHelp() {
  const ctx = useContext(HelpContext);
  if (!ctx) {
    throw new Error("useHelp must be used within HelpProvider");
  }
  return ctx;
}

export function useHelpOptional() {
  return useContext(HelpContext);
}
