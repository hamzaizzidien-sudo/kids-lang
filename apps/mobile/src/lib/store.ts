import type {
  AgeBand,
  CharacterId,
  ConceptId,
  ExerciseTemplate,
  Reward,
} from "@kids-lang/content-schema";
import {
  NEW_REWARDS,
  buy,
  dayOf,
  openBox,
  rewardGame,
  rewardLesson,
  type ChainGoal,
  type Gift,
  type LessonDone,
  type Progress,
  type Rewards,
} from "@kids-lang/engine";
import { getProfile } from "../content";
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
  /** Shared by all of a child's languages. */
  rewards: Rewards;
  world: PaperWorld;
}

/** What the child has put in their own paper world. */
export interface PaperWorld {
  paper?: string;
  /** Where the middle of each piece is, as a share of the width and height. */
  places: Readonly<Record<string, Place>>;
}
export interface Place {
  x: number;
  y: number;
}

export interface Learning {
  progress: Progress;
  completedLessons: string[];
  stickers: ConceptId[];
  /** The activity that opened the last lesson, so the next one opens differently. */
  lastOpener?: ExerciseTemplate;
}

export interface LessonResult extends Pick<LessonDone, "bigFold" | "firstTimeAt" | "exercises"> {
  /** Absent for "smooth the fold" revision, which isn't on the path. */
  lessonId?: string;
  progress: Progress;
  sticker?: ConceptId;
  opener?: ExerciseTemplate;
}

const NO_LEARNING: Learning = { progress: {}, completedLessons: [], stickers: [] };
const NEW_START = { learning: {}, rewards: NEW_REWARDS, world: { places: {} } };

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
  /** The game was played to its end. */
  finishGame(rounds: number): void;
  openBox(gift: Gift): void;
  buy(item: string): void;
  setGoal(goal: ChainGoal): void;
  setWorld(world: PaperWorld): void;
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
            { id, nickname: nickname.trim(), avatar, ageBand: "3-5", ...NEW_START },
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
      finishLesson({ lessonId, progress, sticker, opener, ...played }) {
        updateActive(set, get, (p) => {
          if (!p.lang) return p;
          const cur = p.learning[p.lang] ?? NO_LEARNING;
          return {
            ...p,
            rewards: rewardLesson(p.rewards, {
              ...played,
              profile: getProfile(p.ageBand),
              day: dayOf(Date.now()),
              child: p.id,
            }),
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
      finishGame(rounds) {
        updateActive(set, get, (p) => ({
          ...p,
          rewards: rewardGame(p.rewards, { profile: getProfile(p.ageBand), rounds }),
        }));
      },
      openBox(gift) {
        updateActive(set, get, (p) => ({ ...p, rewards: openBox(p.rewards, gift) }));
      },
      buy(item) {
        updateActive(set, get, (p) => ({ ...p, rewards: buy(p.rewards, item) }));
      },
      setGoal(goal) {
        updateActive(set, get, (p) => ({ ...p, rewards: { ...p.rewards, goal } }));
      },
      setWorld(world) {
        updateActive(set, get, (p) => ({ ...p, world }));
      },
      resetProgress(id) {
        set((s) => ({
          profiles: s.profiles.map((p) => (p.id === id ? { ...p, ...NEW_START } : p)),
        }));
      },
    }),
    {
      name: "kids-lang",
      version: 3,
      storage: createJSONStorage(() => storage),
      // Version 1 was the first prototype: its lessons and scores no longer exist, so keep the
      // players and start their learning afresh. Version 2 had no rewards.
      migrate: (saved, version) => {
        const state = saved as AppState;
        const profiles = state.profiles.map((p) => ({
          ...p,
          ...NEW_START,
          learning: version < 2 ? {} : p.learning,
        }));
        return { ...state, profiles };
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

/** Whether a child's age band has a kind of reward (CLAUDE.md §4). */
export const hasReward = (profile: ChildProfile, reward: Reward) =>
  getProfile(profile.ageBand).rewards.includes(reward);
