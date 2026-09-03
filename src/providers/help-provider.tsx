"use client";

import { createContext, useCallback, useContext, useMemo, useState } from "react";
import {
  completeLesson as completeLessonAction,
  completeTour as completeTourAction,
  dismissTip as dismissTipAction,
  updateChecklist as updateChecklistAction,
} from "@/lib/actions/help";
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

  const apply = useCallback((next: UserHelpState | null) => {
    if (next) setState(next);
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
      dismissTip: async (tipId) => {
        apply(await dismissTipAction(tipId));
      },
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
    }),
    [apply, currentWorkspace?.id, startTourId, state]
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
