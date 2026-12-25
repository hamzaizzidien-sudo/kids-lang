import { GAME_KINDS, type GameKind } from "@kids-lang/engine";
import { BigButton, colors, fonts, space } from "@kids-lang/ui";
import { router } from "expo-router";
import { useTranslation } from "react-i18next";
import { ScrollView, StyleSheet, Text } from "react-native";
import { PAGES } from "../../rewards/badges";
import { Screen } from "../../lib/Screen";
import { learningFor, useActiveProfile } from "../../lib/store";

const NAMES: Record<GameKind, string> = {
  bounce: "Bounce",
  peekaboo: "Peekaboo",
  boats: "Paper boats",
  planes: "Paper planes",
  tower: "Box tower",
  dragon: "Dragon parade",
  treasure: "Treasure map",
  fly: "Fly through",
  frogs: "Jumping frogs",
  pond: "Fishing pond",
  lantern: "Night light",
  garden: "Paper garden",
  safari: "Photo safari",
  marble: "Marble run",
  shop: "Paper shop",
  band: "Paper band",
};
const ENOUGH = 5;

/** Any game, straight away, for a grown-up to look at. */
export default function TryGames() {
  const { t } = useTranslation();
  const profile = useActiveProfile();
  // Things that can be hidden, so that every game works.
  const topic = PAGES.at(-1)!;
  const { stickers } = learningFor(profile, profile?.lang);
  const met = topic.words.filter((id) => stickers.includes(id));
  const words = (met.length >= ENOUGH ? met : topic.words).slice(0, ENOUGH);

  return (
    <Screen>
      <Text style={styles.h1}>{t("parent.games")}</Text>
      <Text style={styles.hint}>{t("parent.gamesHint")}</Text>
      <ScrollView contentContainerStyle={{ gap: space.md }}>
        {GAME_KINDS.map((kind) => (
          <BigButton
            key={kind}
            onPress={() =>
              router.push({
                pathname: "/game",
                params: { try: kind, lesson: topic.unit.lessons[0]!.id, words: words.join() },
              })
            }
            label={NAMES[kind]}
            size={64}
            testID={`try-${kind}`}
          />
        ))}
        <BigButton
          onPress={() => router.back()}
          label={t("parent.done")}
          size={64}
          color={colors.teal}
        />
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  h1: { fontFamily: fonts.latin, fontSize: 28, color: colors.ink },
  hint: { fontFamily: fonts.latinRegular, fontSize: 16, color: colors.inkSoft },
});
