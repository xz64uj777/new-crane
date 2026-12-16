import type { Grade } from "./grade.ts";

export type Progress = {
  best: Record<string, Grade>;
  lastShift: string;
  soundOn: boolean;
};

export const PROGRESS_KEY = "swingshift-progress-v1";

export const DEFAULT_PROGRESS: Progress = {
  best: {},
  lastShift: "first-pick",
  soundOn: true,
};

const GRADES = new Set<Grade>(["S", "A", "B", "C"]);

export function gradeRank(grade: Grade | undefined | null): number {
  if (grade === "S") return 4;
  if (grade === "A") return 3;
  if (grade === "B") return 2;
  if (grade === "C") return 1;
  return 0;
}

export function isBetterGrade(next: Grade, previous: Grade | undefined): boolean {
  return gradeRank(next) > gradeRank(previous);
}

export function loadProgress(): Progress {
  try {
    if (typeof localStorage === "undefined") return { ...DEFAULT_PROGRESS, best: {} };
    const raw = localStorage.getItem(PROGRESS_KEY);
    if (!raw) return { ...DEFAULT_PROGRESS, best: {} };
    const parsed = JSON.parse(raw) as Partial<Progress> | null;
    if (!parsed || typeof parsed !== "object") return { ...DEFAULT_PROGRESS, best: {} };
    const best: Record<string, Grade> = {};
    if (parsed.best && typeof parsed.best === "object") {
      for (const [key, value] of Object.entries(parsed.best)) {
        if (typeof value === "string" && GRADES.has(value as Grade)) best[key] = value as Grade;
      }
    }
    return {
      best,
      lastShift: typeof parsed.lastShift === "string" ? parsed.lastShift : DEFAULT_PROGRESS.lastShift,
      soundOn: parsed.soundOn !== false,
    };
  } catch {
    return { ...DEFAULT_PROGRESS, best: {} };
  }
}

export function saveProgress(progress: Progress): void {
  try {
    if (typeof localStorage === "undefined") return;
    localStorage.setItem(PROGRESS_KEY, JSON.stringify(progress));
  } catch {
    /* Private mode or a full store: the game still plays, it just will not remember. */
  }
}
