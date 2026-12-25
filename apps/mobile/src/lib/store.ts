import type { AgeBand, CharacterId, ConceptId, ExerciseTemplate } from "@kids-lang/content-schema";
import type { Progress } from "@kids-lang/engine";
import { storage } from "./storage";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

/**
 * A child profile on this device only (CLAUDE.md §8): a nickname, a character as avatar,
 * an age band, and learning progress. No real names, no accounts, nothing leaves the device.
 */
export interface ChildProfile {
  id: string;
  nickname: string;
  avatar: CharacterId;
  ageBand: AgeBand;
  lang?: string;
  /** Per target language, so switching languages doesn't mix up what is known. */
  learning: Record<string, Learning>;
}

export interface Learning {
  progress: Progress;
  completedLessons: string[];
  stickers: ConceptId[];
  /** The activity that opened the last lesson, so the next one opens differently. */
  lastOpener?: ExerciseTemplate;
}

export interface LessonResult {
  /** Absent for "smooth the fold" revision, which isn't on the path. */
  lessonId?: string;
  progress: Progress;
  sticker?: ConceptId;
  opener?: ExerciseTemplate;
}

const NO_LEARNING: Learning = { progress: {}, completedLessons: [], stickers: [] };

interface AppState {
  profiles: ChildProfile[];
  activeId?: string;
  /** Write out what is said, so a grown-up can help a child who can't read yet. */
  captions: boolean;
  setCaptions(on: boolean): void;
  /** For grown-ups looking around: every built lesson is playable, whatever the order. */
  openAll: boolean;
  setOpenAll(on: boolean): void;
  addProfile(nickname: string, avatar: CharacterId): string;
  removeProfile(id: string): void;
  selectProfile(id: string): void;
  setLanguage(lang: string): void;
  finishLesson(result: LessonResult): void;
  resetProgress(id: string): void;
}

export const useApp = create<AppState>()(
  persist(
    (set, get) => ({
      profiles: [],
      captions: true,
      setCaptions(captions) {
        set({ captions });
      },
      openAll: false,
      setOpenAll(openAll) {
        set({ openAll });
      },
      addProfile(nickname, avatar) {
        const id = `p${Date.now().toString(36)}`;
        set((s) => ({
          profiles: [
            ...s.profiles,
            { id, nickname: nickname.trim(), avatar, ageBand: "3-5", learning: {} },
          ],
        }));
        return id;
      },
      removeProfile(id) {
        set((s) => ({
          profiles: s.profiles.filter((p) => p.id !== id),
          activeId: s.activeId === id ? undefined : s.activeId,
        }));
      },
      selectProfile(id) {
        set({ activeId: id });
      },
      setLanguage(lang) {
        updateActive(set, get, (p) => ({ ...p, lang }));
      },
      finishLesson({ lessonId, progress, sticker, opener }) {
        updateActive(set, get, (p) => {
          if (!p.lang) return p;
          const cur = p.learning[p.lang] ?? NO_LEARNING;
          return {
            ...p,
            learning: {
              ...p.learning,
              [p.lang]: {
                progress,
                completedLessons:
                  !lessonId || cur.completedLessons.includes(lessonId)
                    ? cur.completedLessons
                    : [...cur.completedLessons, lessonId],
                stickers: sticker ? [...cur.stickers, sticker] : cur.stickers,
                lastOpener: opener ?? cur.lastOpener,
              },
            },
          };
        });
      },
      resetProgress(id) {
        set((s) => ({
          profiles: s.profiles.map((p) => (p.id === id ? { ...p, learning: {} } : p)),
        }));
      },
    }),
    {
      name: "kids-lang",
      version: 2,
      storage: createJSONStorage(() => storage),
      // Version 1 was the first prototype: its lessons and scores no longer exist, so keep the
      // players and start their learning afresh.
      migrate: (saved) => {
        const state = saved as AppState;
        return { ...state, profiles: state.profiles.map((p) => ({ ...p, learning: {} })) };
      },
    },
  ),
);

function updateActive(
  set: (fn: (s: AppState) => Partial<AppState>) => void,
  get: () => AppState,
  fn: (p: ChildProfile) => ChildProfile,
) {
  const { activeId } = get();
  set((s) => ({ profiles: s.profiles.map((p) => (p.id === activeId ? fn(p) : p)) }));
}

export function useActiveProfile(): ChildProfile | undefined {
  return useApp((s) => s.profiles.find((p) => p.id === s.activeId));
}

export function learningFor(profile: ChildProfile | undefined, lang: string | undefined): Learning {
  return (profile && lang && profile.learning[lang]) || NO_LEARNING;
}

// The parent gate opens for a few minutes, in memory only.
let gateOpenUntil = 0;
export const parentGate = {
  open() {
    gateOpenUntil = Date.now() + 5 * 60_000;
  },
  isOpen() {
    return Date.now() < gateOpenUntil;
  },
};
