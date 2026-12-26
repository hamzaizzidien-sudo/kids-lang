import { PaperCharacter } from "@kids-lang/characters";
import {
  dayOf,
  dueWords,
  missionDone,
  storiesBefore,
  storiesReached,
  storyAfter,
  todayFor,
} from "@kids-lang/engine";
import { BigButton, NextBar, colors, fonts, space } from "@kids-lang/ui";
import { Redirect, router, useLocalSearchParams } from "expo-router";
import { useEffect, useRef, useState, type ComponentRef } from "react";
import { useTranslation } from "react-i18next";
import { ScrollView, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { COURSE, SMOOTH_FOLD, stories, units } from "../content";
import { ConceptArt, PaperArt } from "../content/art";
import { hasReward, learningFor, useActiveProfile, useApp } from "../lib/store";
import { useNarrator } from "../lib/useNarrator";
import { lessonStops } from "../map/geometry";
import { ALBUM, MISSION_ART, STAR, boxFacets } from "../rewards/art";
import { ClosedTopic, OpenTopic, regionHeight } from "../map/TopicRegion";

/** Offer extra revision once this many words are ready to come back. */
const SMOOTH_WHEN_DUE = 4;

const FOLD_WATCH_MS = 2200;

const topicOf = (lessonId: string | undefined) =>
  units.findIndex((u) => u.lessons.some((l) => l.id === lessonId));

/**
 * The map: one long sheet of paper, folded along its path. Topics come in the order children
 * learn best, first words first. Finishing a lesson brings the child back here with `crease` set,
 * to make the next fold themselves.
 */
export default function World() {
  const { t } = useTranslation();
  const { width, height } = useWindowDimensions();
  const { crease } = useLocalSearchParams<{ crease?: string }>();
  const profile = useActiveProfile();
  const captions = useApp((s) => s.captions);
  const openAll = useApp((s) => s.openAll);
  const [made, setMade] = useState<string>();
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);

  const learning = learningFor(profile, profile?.lang);
  const done = learning.completedLessons;
  const waiting = crease && crease !== made && done.includes(crease) ? crease : undefined;
  const current = COURSE.find((id) => !done.includes(id));

  // Where the child is on the path: the crease to make, the next lesson, or the end.
  const at = waiting ?? current ?? COURSE.at(-1)!;
  const topic = topicOf(at);
  const step = units[topic]!.lessons.findIndex((l) => l.id === at);
  const told = learning.told ?? [];
  // A finished topic ends with a scene of the story.
  const ending = waiting ? undefined : storyAfter(done, units, stories, told);
  const line = waiting
    ? t("world.crease")
    : ending
      ? t("world.story")
      : t("world.intro", { unit: t(`units.${units[topic]!.id}`) });
  const tamu = useNarrator(line, "explorer");

  useEffect(() => {
    const above = units.slice(0, topic).reduce((sum, u) => sum + regionHeight(u, width), 0);
    const stops = lessonStops(units[topic]!.lessons.length, width);
    const stop = waiting ? (stops[step]!.y + stops[step + 1]!.y) / 2 : stops[step]!.y;
    const y = Math.max(0, above + stop - height * 0.4);
    // After a crease, stay to watch the paper fold before moving on.
    const pause = made && !waiting ? FOLD_WATCH_MS : 250;
    const timer = setTimeout(() => scroll.current?.scrollTo({ y, animated: true }), pause);
    return () => clearTimeout(timer);
  }, [topic, step, waiting, made, width, height]);

  if (!profile) return <Redirect href="/" />;
  if (!profile.lang) return <Redirect href="/language" />;
  const due = dueWords(learning.progress, Date.now());
  const watch = (ids: string[], lesson?: string) =>
    router.push({ pathname: "/story", params: { ids: ids.join(), lesson } });
  const play = (lessonId: string) => {
    // The next lesson may have a scene of the story to go before it.
    const before = lessonId === current ? storiesBefore(lessonId, units, stories, told) : [];
    if (before.length) return watch(before, lessonId);
    router.push({ pathname: "/lesson/[lessonId]", params: { lessonId } });
  };
  const reached = storiesReached(done, units, stories, told);
  const today = todayFor(profile.rewards, dayOf(Date.now()), profile.id);
  const onCreased = () => setMade(waiting);

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.top}>
        <BigButton onPress={() => router.dismissTo("/")} label={t("world.home")} size={64}>
          <PaperCharacter
            interactive={false}
            character={profile.avatar}
            mood="wave"
            size={40}
            appearOnMount={false}
          />
        </BigButton>
        {hasReward(profile, "quests") && (
          <BigButton
            onPress={() => router.push("/missions")}
            label={t("missions.title")}
            size={64}
            testID="missions"
          >
            <PaperArt facets={MISSION_ART[today.missions[0]!]} size={36} />
            <View style={styles.dots}>
              {today.missions.map((id) => (
                <View key={id} style={[styles.dot, missionDone(id, today.tally) && styles.done]} />
              ))}
            </View>
          </BigButton>
        )}
        {hasReward(profile, "collections") && (
          <BigButton
            onPress={() => router.push("/my-world")}
            label={t("myWorld.title")}
            size={64}
            testID="to-my-world"
          >
            <PaperArt facets={STAR} size={34} />
            <Text style={styles.stars} testID="stars">
              {profile.rewards.stars}
            </Text>
          </BigButton>
        )}
        {hasReward(profile, "stickers") && (
          <BigButton
            onPress={() => router.push("/album")}
            label={t("album.title")}
            size={64}
            testID="to-album"
          >
            <PaperArt facets={ALBUM} size={46} />
          </BigButton>
        )}
      </View>
      <View style={styles.map}>
        <ScrollView ref={scroll} scrollEnabled={!waiting} testID="map">
          {units.map((unit, i) =>
            unit.lessons.length ? (
              <OpenTopic
                key={unit.id}
                unit={unit}
                width={width}
                completed={done}
                current={current}
                openAll={openAll}
                pending={waiting && i === topic ? { lesson: step, onCreased } : undefined}
                greeting={captions && i === topic ? line : undefined}
                tamu={i === topic ? tamu : undefined}
                onPlay={play}
                scenes={reached}
                onWatch={watch}
              />
            ) : (
              <ClosedTopic key={unit.id} unit={unit} width={width} seed={i} />
            ),
          )}
        </ScrollView>
        <View style={styles.extras} pointerEvents="box-none">
          {/* A box that was left unopened waits here. */}
          {profile.rewards.boxes > 0 && !waiting && (
            <BigButton
              onPress={() => router.push("/gift")}
              label={t("box.pick")}
              size={64}
              testID="to-gift"
            >
              <PaperArt facets={boxFacets(0)} size={44} />
            </BigButton>
          )}
          {due.length >= SMOOTH_WHEN_DUE && !waiting && !profile.rewards.boxes && (
            <BigButton
              onPress={() => play(SMOOTH_FOLD.id)}
              label={t("world.smooth")}
              size={64}
              color={colors.leaf}
              testID="smooth-the-fold"
            >
              <ConceptArt conceptId={due[0]!} size={42} />
            </BigButton>
          )}
        </View>
      </View>
      <View style={styles.foot}>
        {waiting ? (
          <NextBar
            onPress={onCreased}
            label={t("world.makeCrease")}
            showLabel={captions}
            testID="make-crease"
          />
        ) : ending ? (
          <NextBar
            onPress={() => watch([ending])}
            label={t("world.toStory")}
            showLabel={captions}
            testID="to-story"
          />
        ) : (
          current && (
            <NextBar
              onPress={() => play(current)}
              label={t("world.play", { number: step + 1 })}
              showLabel={captions}
              testID="play-next"
            />
          )
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.paper },
  map: { flex: 1 },
  top: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    borderBottomWidth: 2,
    borderColor: colors.ink,
    zIndex: 1,
    backgroundColor: colors.paper,
  },
  foot: {
    paddingHorizontal: space.md,
    paddingTop: space.sm,
    borderTopWidth: 2,
    borderColor: colors.ink,
    backgroundColor: colors.paper,
  },
  dots: { flexDirection: "row", gap: 4, marginTop: 3 },
  dot: { width: 9, height: 9, borderWidth: 1.5, borderColor: colors.ink },
  done: { backgroundColor: colors.gold },
  stars: { fontFamily: fonts.latin, fontSize: 16, lineHeight: 18, color: colors.ink },
  /** Over the map, below the bar: only there when there's something to do. */
  extras: { position: "absolute", right: space.md, top: space.md },
});
