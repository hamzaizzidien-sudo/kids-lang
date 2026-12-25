import { PaperCharacter, type CharacterController } from "@kids-lang/characters";
import type { CharacterId } from "@kids-lang/content-schema";
import { MISSION_GOALS, dayOf, missionDone, todayFor, type MissionId } from "@kids-lang/engine";
import { NextBar, PaperCard, SpokenLine, TickIcon, colors, space } from "@kids-lang/ui";
import { Redirect, router } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, View } from "react-native";
import { PaperArt } from "../content/art";
import { audio, lineRef } from "../lib/audio";
import { Fit } from "../lib/Fit";
import { Screen } from "../lib/Screen";
import { useActiveProfile, useApp } from "../lib/store";
import { MISSION_ART, STAR } from "../rewards/art";

/** Who asks for each mission. */
const ASKS: Record<MissionId, CharacterId> = {
  lessons: "explorer",
  games: "silly",
  find: "guide",
  chain: "cheerleader",
  say: "calm",
};

/** Today's three missions, each asked for by a friend. Tap one to hear it again. */
export default function Missions() {
  const { t } = useTranslation();
  const captions = useApp((s) => s.captions);
  const profile = useActiveProfile();
  const [day] = useState(() => dayOf(Date.now()));
  const friends = useRef(new Map<MissionId, CharacterController>());
  const [asking, setAsking] = useState<MissionId>();
  /** Goes up when the child taps a card, so the round of introductions stops there. */
  const turn = useRef(0);

  const today = profile && todayFor(profile.rewards, day, profile.id);
  const ask = async (id: MissionId) => {
    setAsking(id);
    await friends.current.get(id)?.talk(lineRef(t(`missions.${id}`), ASKS[id]));
  };

  useEffect(() => {
    const mine = turn.current;
    const timer = setTimeout(async () => {
      for (const id of today?.missions ?? []) {
        if (turn.current !== mine) return;
        if (!missionDone(id, today!.tally)) await ask(id);
      }
      if (turn.current === mine) setAsking(undefined);
    }, 1300);
    return () => {
      // eslint-disable-next-line react-hooks/exhaustive-deps
      turn.current++;
      clearTimeout(timer);
      audio.stop();
    };
    // Once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!today) return <Redirect href="/" />;
  return (
    <Screen>
      <Fit>
        <View style={styles.cards} accessibilityLabel={t("missions.title")}>
          {today.missions.map((id, i) => {
            const done = missionDone(id, today.tally);
            const so = Math.min(MISSION_GOALS[id], today.tally[id] ?? 0);
            return (
              <Pressable
                key={id}
                onPress={() => {
                  turn.current++;
                  void ask(id);
                }}
                accessibilityRole="button"
                accessibilityLabel={t(`missions.${id}`)}
                testID={`mission-${id}`}
              >
                <PaperCard
                  color={done ? colors.leaf : asking === id ? "#FCE9B8" : colors.card}
                  style={styles.card}
                >
                  <View style={styles.inside}>
                    <PaperCharacter
                      ref={(c) => {
                        if (c) friends.current.set(id, c);
                        else friends.current.delete(id);
                      }}
                      character={ASKS[id]}
                      mood={done ? "celebrating" : "wave"}
                      size={92}
                      interactive={false}
                      appearDelaySec={i * 0.25}
                    />
                    <View style={styles.what}>
                      {captions && <SpokenLine size={18}>{t(`missions.${id}`)}</SpokenLine>}
                      <View style={styles.dots}>
                        {Array.from({ length: MISSION_GOALS[id] }, (_, n) => (
                          <View key={n} style={[styles.dot, n < so && styles.full]} />
                        ))}
                      </View>
                    </View>
                    <View>
                      <PaperArt facets={MISSION_ART[id]} size={64} />
                      <View style={styles.badge}>
                        {done ? (
                          <TickIcon size={30} color={colors.tealDark} />
                        ) : (
                          <PaperArt facets={STAR} size={28} />
                        )}
                      </View>
                    </View>
                  </View>
                </PaperCard>
              </Pressable>
            );
          })}
        </View>
      </Fit>
      <NextBar
        onPress={() => router.dismissTo("/world")}
        label={t("myWorld.map")}
        showLabel={captions}
        testID="missions-next"
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  cards: { gap: space.md, width: 340 },
  card: { padding: space.sm },
  inside: { flexDirection: "row", alignItems: "center", gap: space.sm },
  what: { flex: 1, gap: space.sm, alignItems: "center" },
  dots: { flexDirection: "row", flexWrap: "wrap", gap: 5, justifyContent: "center" },
  dot: {
    width: 16,
    height: 16,
    borderWidth: 2,
    borderColor: colors.ink,
    transform: [{ rotate: "45deg" }],
    margin: 2,
  },
  full: { backgroundColor: colors.gold },
  badge: { position: "absolute", right: -6, bottom: -8 },
});
