import { PaperCharacter } from "@kids-lang/characters";
import { dueWords } from "@kids-lang/engine";
import { BigButton, PaperCard, colors, fonts, space } from "@kids-lang/ui";
import { Redirect, router } from "expo-router";
import { useTranslation } from "react-i18next";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { SMOOTH_FOLD, lessons, units } from "../content";
import { ConceptArt, placeholderEmoji } from "../content/art";
import { Screen } from "../lib/Screen";
import { learningFor, useActiveProfile } from "../lib/store";
import { useNarrator } from "../lib/useNarrator";

/** Offer extra revision once this many words are ready to come back. */
const SMOOTH_WHEN_DUE = 4;

/** World map. Tamu (explorer) unfolds to introduce the unit. Units without lessons stay folded. */
export default function World() {
  const { t } = useTranslation();
  const profile = useActiveProfile();
  const firstOpen = units.find((u) => u.lessons.length > 0);
  const tamu = useNarrator(
    firstOpen && t("world.intro", { unit: t(`units.${firstOpen.id}`) }),
    "explorer",
  );
  if (!profile) return <Redirect href="/" />;
  if (!profile.lang) return <Redirect href="/language" />;
  const learning = learningFor(profile, profile.lang);
  const due = dueWords(learning.progress, Date.now());
  const play = (lessonId: string) =>
    router.push({ pathname: "/lesson/[lessonId]", params: { lessonId } });

  return (
    <Screen>
      <View style={styles.top}>
        <BigButton onPress={() => router.dismissTo("/")} label={t("world.home")} size={64}>
          <PaperCharacter
            interactive={false}
            character={profile.avatar}
            mood="wave"
            size={52}
            appearOnMount={false}
          />
        </BigButton>
        <View style={styles.stickers} accessibilityLabel={`${learning.stickers.length} stickers`}>
          {learning.stickers.slice(-6).map((s, i) => (
            <ConceptArt key={`${s}${i}`} conceptId={s} size={32} />
          ))}
        </View>
      </View>
      <ScrollView contentContainerStyle={styles.map}>
        {due.length >= SMOOTH_WHEN_DUE && (
          <BigButton
            onPress={() => play(SMOOTH_FOLD.id)}
            label={t("world.smooth")}
            size={88}
            color={colors.leaf}
            testID="smooth-the-fold"
          >
            <View style={styles.smooth}>
              {due.slice(0, 3).map((id) => (
                <ConceptArt key={id} conceptId={id} size={52} />
              ))}
            </View>
          </BigButton>
        )}
        {units.map((unit) => {
          const open = unit.lessons.length > 0;
          // Later lessons lean on earlier words, so only the next one opens.
          const next = unit.lessons.find((l) => !learning.completedLessons.includes(l.id));
          const done = unit.lessons.filter((l) => learning.completedLessons.includes(l.id)).length;
          return (
            <PaperCard
              key={unit.id}
              color={open ? colors.card : colors.paper}
              style={[styles.unit, !open && styles.folded]}
            >
              <View style={styles.unitHead}>
                <Text style={styles.unitEmoji}>{placeholderEmoji(`unit.${unit.id}`)}</Text>
                {open && unit.id === firstOpen?.id && (
                  <PaperCharacter
                    ref={tamu}
                    character="explorer"
                    mood="wave"
                    size={110}
                    appearDelaySec={0.2}
                  />
                )}
                <Text
                  style={styles.unitTitle}
                  accessibilityLabel={
                    open ? t(`units.${unit.id}`) : `${t(`units.${unit.id}`)}, ${t("world.soon")}`
                  }
                >
                  {open ? "★".repeat(done) + "☆".repeat(unit.lessons.length - done) : "…"}
                </Text>
              </View>
              {open && (
                <View style={styles.stones}>
                  {unit.lessons.map((ref, i) => {
                    const complete = learning.completedLessons.includes(ref.id);
                    return (
                      <BigButton
                        key={ref.id}
                        onPress={() => play(ref.id)}
                        label={`${t(`units.${unit.id}`)} ${i + 1}`}
                        size={68}
                        color={
                          complete ? colors.gold : ref.id === next?.id ? colors.teal : colors.paper
                        }
                        disabled={!complete && ref.id !== next?.id}
                        testID={`lesson-${ref.id}`}
                      >
                        <Text style={styles.stoneText}>
                          {lessons.get(ref.id)?.kind === "bigFold" ? "★" : i + 1}
                        </Text>
                      </BigButton>
                    );
                  })}
                </View>
              )}
            </PaperCard>
          );
        })}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: "row", alignItems: "center", gap: space.md },
  stickers: { flexDirection: "row", gap: space.xs, flex: 1, justifyContent: "flex-end" },
  map: { gap: space.lg, paddingBottom: space.xxl },
  unit: { padding: space.sm },
  folded: { opacity: 0.45 },
  unitHead: { flexDirection: "row", alignItems: "center", gap: space.md },
  unitEmoji: { fontSize: 44 },
  unitTitle: {
    fontFamily: fonts.latin,
    fontSize: 26,
    color: colors.goldDark,
    flex: 1,
    textAlign: "right",
  },
  smooth: { flexDirection: "row", gap: space.md },
  stones: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: space.sm,
    justifyContent: "center",
    paddingVertical: space.md,
  },
  stoneText: { fontFamily: fonts.latin, fontSize: 26, color: colors.ink },
});
