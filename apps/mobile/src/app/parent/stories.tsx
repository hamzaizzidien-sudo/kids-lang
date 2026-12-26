import { BigButton, colors, fonts, space } from "@kids-lang/ui";
import { router } from "expo-router";
import { useTranslation } from "react-i18next";
import { ScrollView, StyleSheet, Text } from "react-native";
import { stories } from "../../content";
import { Screen } from "../../lib/Screen";

const PART = { opening: "The beginning", start: "before", end: "after" };

/** Any scene of the story, straight away, for a grown-up to look at. */
export default function WatchStories() {
  const { t } = useTranslation();
  return (
    <Screen>
      <Text style={styles.h1}>{t("parent.stories")}</Text>
      <Text style={styles.hint}>{t("parent.storiesHint")}</Text>
      <ScrollView contentContainerStyle={{ gap: space.md }}>
        {stories.map(({ id, when, unitId }) => (
          <BigButton
            key={id}
            onPress={() => router.push({ pathname: "/story", params: { ids: id, look: "1" } })}
            label={unitId ? `${t(`units.${unitId}`)}: ${PART[when]}` : PART[when]}
            size={64}
            testID={`story-${id}`}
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
