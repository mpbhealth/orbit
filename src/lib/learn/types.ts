export type LessonRole = "all" | "admin";
export type LessonDepth = "full" | "article";
export type LessonTrack =
  | "start"
  | "station"
  | "os"
  | "boards"
  | "work"
  | "collab"
  | "admin"
  | "migrate";

export interface LessonStep {
  title: string;
  body: string;
}

export interface Lesson {
  id: string;
  track: LessonTrack;
  title: string;
  summary: string;
  minutes: number;
  version: number;
  depth: LessonDepth;
  requiredRole: LessonRole;
  demo: string;
  tourId?: string;
  tryPath?: string;
  videoUrl?: string;
  mondayHint?: string;
  steps: LessonStep[];
}

export interface TourStep {
  target: string;
  title: string;
  body: string;
  mondayHint?: string;
}

export interface LearnSpotDef {
  id: string;
  title: string;
  body: string;
  mondayHint?: string;
  lessonId: string;
  tourTarget?: string;
  pathHint?: string;
  global?: boolean;
}

export interface PageTourDef {
  id: string;
  routeHint: string;
  steps: TourStep[];
}

export interface FeatureTipDef {
  id: string;
  title: string;
  body: string;
  learnHref?: string;
}

export interface ChecklistItem {
  id: string;
  label: string;
  href?: string;
}

export type ChecklistState = Record<string, boolean>;

export interface UserHelpState {
  user_id: string;
  completed_lessons: string[];
  completed_tours: string[];
  dismissed_tips: string[];
  checklist: ChecklistState;
  completed_lesson_versions: Record<string, number>;
  onboarding_completed_at: string | null;
  learn_mode: boolean;
  updated_at: string;
}

export const EMPTY_HELP_STATE: UserHelpState = {
  user_id: "",
  completed_lessons: [],
  completed_tours: [],
  dismissed_tips: [],
  checklist: {},
  completed_lesson_versions: {},
  onboarding_completed_at: null,
  learn_mode: false,
  updated_at: "",
};

export const TRACK_LABELS: Record<LessonTrack, string> = {
  migrate: "Coming from monday.com",
  start: "Getting Started",
  station: "Command Station",
  os: "Command OS",
  boards: "Boards & Items",
  work: "My Work & Calendar",
  collab: "Collaboration",
  admin: "Admin & Automations",
};
