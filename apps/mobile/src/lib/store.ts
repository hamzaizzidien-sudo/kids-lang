import type {
  AgeBand,
  CharacterId,
  ConceptId,
  ExerciseTemplate,
  Reward,
} from "@kids-lang/content-schema";
import {
  NEW_REWARDS,
  addBadges,
  buy,
  dayOf,
  openBox,
  rewardGame,
  rewardLesson,
  type ChainGoal,
  type GameKind,
  type Gift,
  type LessonDone,
  type Progress,
  type Rewards,
} from "@kids-lang/engine";
import { getProfile } from "../content";
import { badgesFor, taughtIn } from "../rewards/badges";
import { mergePlayers, type Brought } from "./movePlayers";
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
  /** Times each game has been finished, so it's only explained while it's new. */
  played: Partial<Record<GameKind, number>>;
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
  /** Scenes of the story that have been told. It's told afresh in each language. */
  told?: string[];
}

export interface LessonResult extends Pick<LessonDone, "bigFold" | "firstTimeAt" | "exercises"> {
  /** Absent for "smooth the fold" revision, which isn't on the path. */
  lessonId?: string;
  progress: Progress;
  stickers: readonly ConceptId[];
  opener?: ExerciseTemplate;
}

const NO_LEARNING: Learning = { progress: {}, completedLessons: [], stickers: [] };
const NEW_START = { learning: {}, rewards: NEW_REWARDS, world: { places: {} }, played: {} };

/** Goes up when the shape of a saved player changes; upgradePlayers then has to handle the old one. */
export const SAVE_VERSION = 5;

/**
 * Version 1 was the first prototype: its lessons and scores no longer exist, so keep the players and
 * start their learning afresh. Version 2 had no rewards, and version 3 no album: every word already
 * taught gets its sticker.
 */
export function upgradePlayers(players: ChildProfile[], version: number): ChildProfile[] {
  return players.map((p) => {
    const learning = version < 2 ? {} : { ...p.learning };
    for (const [lang, was] of Object.entries(learning)) {
      const missing = taughtIn(was.completedLessons).filter((w) => !was.stickers.includes(w));
      learning[lang] = { ...was, stickers: [...was.stickers, ...missing] };
    }
    // An old "earned" is only about a lesson that's over.
    const { earned, badges } = NEW_REWARDS;
    const rewards = version < 3 ? NEW_REWARDS : { ...p.rewards, earned, badges };
    return {
      ...p,
      world: version < 3 ? NEW_START.world : p.world,
      played: version < 5 ? {} : p.played,
      learning,
      rewards: { ...rewards, badges: badgesFor(learning, rewards) },
    };
  });
}

interface AppState {
  profiles: ChildProfile[];
  activeId?: string;
  /** Write out what is said, so a grown-up can help a child who can't read yet. */
  captions: boolean;
  setCaptions(on: boolean): void;
  /** For grown-ups looking around: every built lesson is playable, whatever the order. */
  openAll: boolean;
  setOpenAll(on: boolean): void;
  /** Whether a grown-up has let the app listen. Unset until they've been asked. */
  microphone?: boolean;
  setMicrophone(on: boolean): void;
  addProfile(nickname: string, avatar: CharacterId): string;
  /** Players brought from another device. Says what became of each. */
  bringPlayers(players: readonly ChildProfile[]): Brought;
  removeProfile(id: string): void;
  selectProfile(id: string): void;
  setLanguage(lang: string): void;
  finishLesson(result: LessonResult): void;
  /** A scene of the story was watched, or skipped. */
  tellStory(id: string): void;
  /** The game was played to its end. */
  finishGame(kind: GameKind, rounds: number): void;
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
      setMicrophone(microphone) {
        set({ microphone });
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
      bringPlayers(players) {
        const { profiles, brought } = mergePlayers(get().profiles, players);
        set({ profiles });
        return brought;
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
      finishLesson({ lessonId, progress, stickers, opener, ...played }) {
        updateActive(set, get, (p) => {
          if (!p.lang) return p;
          const cur = p.learning[p.lang] ?? NO_LEARNING;
          const learning = {
            ...p.learning,
            [p.lang]: {
              ...cur,
              progress,
              completedLessons:
                !lessonId || cur.completedLessons.includes(lessonId)
                  ? cur.completedLessons
                  : [...cur.completedLessons, lessonId],
              stickers: [...cur.stickers, ...stickers],
              lastOpener: opener ?? cur.lastOpener,
            },
          };
          const profile = getProfile(p.ageBand);
          const day = dayOf(Date.now());
          const rewards = rewardLesson(p.rewards, { ...played, profile, day, child: p.id });
          const badges = profile.rewards.includes("stickers") ? badgesFor(learning, rewards) : [];
          return { ...p, learning, rewards: addBadges(rewards, badges) };
        });
      },
      tellStory(id) {
        updateActive(set, get, (p) => {
          const cur = learningFor(p, p.lang);
          if (!p.lang || cur.told?.includes(id)) return p;
          const told = [...(cur.told ?? []), id];
          return { ...p, learning: { ...p.learning, [p.lang]: { ...cur, told } } };
        });
      },
      finishGame(kind, rounds) {
        updateActive(set, get, (p) => ({
          ...p,
          played: { ...p.played, [kind]: (p.played[kind] ?? 0) + 1 },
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
      version: SAVE_VERSION,
      storage: createJSONStorage(() => storage),
      migrate: (saved, version) => {
        const state = saved as AppState;
        return { ...state, profiles: upgradePlayers(state.profiles, version) };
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
