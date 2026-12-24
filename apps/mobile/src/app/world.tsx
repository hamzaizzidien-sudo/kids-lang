import { PaperCharacter } from "@kids-lang/characters";
import { dueWords } from "@kids-lang/engine";
import { BigButton, colors, space } from "@kids-lang/ui";
import { Redirect, router, useLocalSearchParams } from "expo-router";
import { useEffect, useRef, useState, type ComponentRef } from "react";
import { useTranslation } from "react-i18next";
import { ScrollView, StyleSheet, View, useWindowDimensions } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { SMOOTH_FOLD, units } from "../content";
import { ConceptArt, meaningOf } from "../content/art";
import { learningFor, useActiveProfile, useApp } from "../lib/store";
import { useNarrator } from "../lib/useNarrator";
import { lessonStops } from "../map/geometry";
import { ClosedTopic, OpenTopic } from "../map/TopicRegion";

/** Offer extra revision once this many words are ready to come back. */
const SMOOTH_WHEN_DUE = 4;

// Topics you can play come first, so the path never starts with a locked door.
const TOPICS = [...units].sort((a, b) => Number(!a.lessons.length) - Number(!b.lessons.length));
const OPEN = TOPICS[0]!;

/**
 * The map: one long sheet of paper, folded along its path. Finishing a lesson brings the child
 * back here with `crease` set, to make the next fold themselves.
 */
export default function World() {
  const { t } = useTranslation();
  const { width, height } = useWindowDimensions();
  const { crease } = useLocalSearchParams<{ crease?: string }>();
  const profile = useActiveProfile();
  const captions = useApp((s) => s.captions);
  const [made, setMade] = useState<string>();
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);

  const learning = learningFor(profile, profile?.lang);
  const just = OPEN.lessons.findIndex((l) => l.id === crease);
  const waiting =
    just >= 0 && crease !== made && learning.completedLessons.includes(OPEN.lessons[just]!.id);
  const line = waiting ? t("world.crease") : t("world.intro", { unit: t(`units.${OPEN.id}`) });
  const tamu = useNarrator(line, "explorer");

  // Keep the child's place on the path in view.
  const next = OPEN.lessons.findIndex((l) => !learning.completedLessons.includes(l.id));
  const place = waiting ? just + 0.5 : next === -1 ? OPEN.lessons.length : next;
  useEffect(() => {
    const stops = lessonStops(OPEN.lessons.length, width);
    const [a, b] = [stops[Math.floor(place)]!, stops[Math.ceil(place)]!];
    const y = Math.max(0, (a.y + b.y) / 2 - height * 0.42);
    const timer = setTimeout(() => scroll.current?.scrollTo({ y, animated: true }), 250);
    return () => clearTimeout(timer);
  }, [place, width, height]);

  if (!profile) return <Redirect href="/" />;
  if (!profile.lang) return <Redirect href="/language" />;
  const due = dueWords(learning.progress, Date.now());
  const play = (lessonId: string) =>
    router.push({ pathname: "/lesson/[lessonId]", params: { lessonId } });

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <View style={styles.top}>
        <BigButton onPress={() => router.dismissTo("/")} label={t("world.home")} size={64}>
          <PaperCharacter
            interactive={false}
            character={profile.avatar}
            mood="wave"
            size={46}
            appearOnMount={false}
          />
        </BigButton>
        {due.length >= SMOOTH_WHEN_DUE && !waiting && (
          <BigButton
            onPress={() => play(SMOOTH_FOLD.id)}
            label={t("world.smooth")}
            size={64}
            color={colors.leaf}
            testID="smooth-the-fold"
          >
            <View style={styles.smooth}>
              {due.slice(0, 3).map((id) => (
                <ConceptArt key={id} conceptId={id} size={34} />
              ))}
            </View>
          </BigButton>
        )}
        <View
          style={styles.stickers}
          accessibilityLabel={learning.stickers.map(meaningOf).join(", ")}
        >
          {learning.stickers.slice(-4).map((s, i) => (
            <ConceptArt key={`${s}${i}`} conceptId={s} size={32} />
          ))}
        </View>
      </View>
      <ScrollView ref={scroll} scrollEnabled={!waiting} testID="map">
        {TOPICS.map((unit, i) =>
          unit === OPEN && unit.lessons.length ? (
            <OpenTopic
              key={unit.id}
              unit={unit}
              width={width}
              completed={learning.completedLessons}
              pending={waiting ? { lesson: just, onCreased: () => setMade(crease) } : undefined}
              greeting={captions ? line : undefined}
              tamu={tamu}
              onPlay={play}
            />
          ) : (
            <ClosedTopic key={unit.id} unit={unit} width={width} seed={i} />
          ),
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.paper },
  top: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    borderBottomWidth: 2,
    borderColor: colors.ink,
    zIndex: 1,
    backgroundColor: colors.paper,
  },
  smooth: { flexDirection: "row", gap: space.xs },
  stickers: { flexDirection: "row", gap: space.xs, flex: 1, justifyContent: "flex-end" },
});
