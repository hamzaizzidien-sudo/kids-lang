import {
  Chatterbox,
  PaperCharacter,
  type CharacterController,
  type ChatterboxController,
} from "@kids-lang/characters";
import { stickerState } from "@kids-lang/engine";
import {
  BackIcon,
  BigButton,
  NextBar,
  NextIcon,
  SpeechBubble,
  SpokenLine,
  TargetText,
  colors,
  fonts,
  space,
} from "@kids-lang/ui";
import { Redirect, router } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { getPack } from "../content";
import { meaningOf } from "../content/art";
import { audio, lineRef } from "../lib/audio";
import { Fit } from "../lib/Fit";
import { Screen } from "../lib/Screen";
import { learningFor, useActiveProfile, useApp } from "../lib/store";
import { lookOf } from "../map/scenery";
import { BADGES, PAGES } from "../rewards/badges";
import { badgeLine } from "../rewards/lines";
import { BadgeSticker, WordSticker } from "../rewards/Sticker";

const COLUMNS = 4;
const MAX_STICKER = 92;
const SPECIAL_PAPER = "#F7D98B";

/** The sticker album: a page for each topic, then one for special stickers. */
export default function Album() {
  const { t } = useTranslation();
  const { width } = useWindowDimensions();
  const captions = useApp((s) => s.captions);
  const profile = useActiveProfile();
  const lang = profile?.lang;
  const { stickers } = learningFor(profile, lang);
  // Open where the newest sticker is.
  const [page, setPage] = useState(() =>
    Math.max(
      0,
      PAGES.findIndex((p) => p.words.includes(stickers.at(-1) ?? "")),
    ),
  );
  const [chosen, setChosen] = useState<string>();
  const [line, setLine] = useState<string>(t("album.intro"));
  const nilo = useRef<CharacterController>(null);
  const chatterbox = useRef<ChatterboxController>(null);

  useEffect(() => {
    const intro = t("album.intro");
    const timer = setTimeout(() => void nilo.current?.talk(lineRef(intro, "guide")), 1000);
    return () => {
      clearTimeout(timer);
      audio.stop();
    };
  }, [t]);
  // The word is said once its sticker, and the chatterbox beside it, are on the page.
  const word = chosen && lang ? getPack(lang).lexemes[chosen] : undefined;
  const clip = word?.audio.chatterbox;
  const [taps, setTaps] = useState(0);
  useEffect(() => {
    if (!clip) return;
    const timer = setTimeout(() => void chatterbox.current?.say(clip), 250);
    return () => clearTimeout(timer);
  }, [clip, taps]);

  if (!profile || !lang) return <Redirect href="/" />;
  const pack = getPack(lang);
  const topic = PAGES[page];
  const count = PAGES.length + 1;
  const inside = Math.min(width - space.md * 2, 440);
  const size = Math.min(MAX_STICKER, (inside - space.sm * (COLUMNS + 1)) / COLUMNS);

  const speak = (text: string) => {
    setChosen(undefined);
    setLine(text);
    // Nilo may have only just come back.
    setTimeout(() => void nilo.current?.talk(lineRef(text, "guide")), 60);
  };
  const turnTo = (to: number) => {
    audio.stop();
    audio.effect("flap");
    setChosen(undefined);
    setPage((to + count) % count);
  };
  const tap = (id: string) => {
    audio.stop();
    if (stickerState(stickers, id) === "none") return speak(t("album.soon"));
    setChosen(id);
    setTaps(taps + 1);
  };

  return (
    <Screen>
      <View style={styles.top}>
        <BigButton
          onPress={() => turnTo(page - 1)}
          label={t("album.back")}
          size={64}
          testID="page-back"
        >
          <BackIcon size={34} />
        </BigButton>
        <Text style={styles.title} testID="page-title">
          {topic ? t(`units.${topic.unit.id}`) : t("album.special")}
        </Text>
        <BigButton
          onPress={() => turnTo(page + 1)}
          label={t("album.next")}
          size={64}
          testID="page-next"
        >
          <NextIcon size={34} />
        </BigButton>
      </View>
      <Fit>
        <View style={styles.middle}>
          <View style={styles.show}>
            {chosen && word ? (
              <Pressable
                onPress={() => tap(chosen)}
                style={styles.chosen}
                accessibilityRole="button"
                accessibilityLabel={meaningOf(chosen)}
                testID="chosen"
              >
                <Chatterbox ref={chatterbox} size={84} />
                <WordSticker
                  key={chosen}
                  id={chosen}
                  state={stickerState(stickers, chosen)}
                  size={128}
                  moving
                />
                {captions && (
                  <View style={styles.word}>
                    <TargetText direction={pack.direction} lang={lang} size={24}>
                      {word.text}
                    </TargetText>
                    <Text style={styles.meaning}>{meaningOf(chosen)}</Text>
                  </View>
                )}
              </Pressable>
            ) : (
              <View style={styles.chosen}>
                <PaperCharacter ref={nilo} character="guide" mood="wave" size={110} />
                {captions && (
                  <View style={styles.said}>
                    <SpeechBubble>
                      <SpokenLine size={18}>{line}</SpokenLine>
                    </SpeechBubble>
                  </View>
                )}
              </View>
            )}
          </View>
          <View
            style={[
              styles.page,
              {
                width: inside,
                backgroundColor: topic ? lookOf(topic.unit.id).papers[0] : SPECIAL_PAPER,
              },
            ]}
          >
            {topic
              ? topic.words.map((id, i) => (
                  <Pressable
                    key={id}
                    onPress={() => tap(id)}
                    accessibilityRole="button"
                    accessibilityLabel={meaningOf(id)}
                    style={tilt(i)}
                    testID={`sticker-${id}`}
                  >
                    <WordSticker id={id} state={stickerState(stickers, id)} size={size} />
                  </Pressable>
                ))
              : BADGES.map((id, i) => (
                  <Pressable
                    key={id}
                    onPress={() => speak(badgeLine(id))}
                    accessibilityRole="button"
                    accessibilityLabel={badgeLine(id)}
                    style={tilt(i)}
                    testID={`badge-${id}`}
                  >
                    <BadgeSticker id={id} has={profile.rewards.badges.includes(id)} size={size} />
                  </Pressable>
                ))}
          </View>
          <View style={styles.dots}>
            {Array.from({ length: count }, (_, i) => (
              <View key={i} style={[styles.dot, i === page && styles.here]} />
            ))}
          </View>
        </View>
      </Fit>
      <NextBar
        onPress={() => router.dismissTo("/world")}
        label={t("myWorld.map")}
        showLabel={captions}
        testID="album-next"
      />
    </Screen>
  );
}

/** Stuck on by hand, so never quite straight. */
const tilt = (i: number) => ({ transform: [{ rotate: `${[-3, 2, -1, 4, 1, -4][i % 6]!}deg` }] });

const styles = StyleSheet.create({
  top: { flexDirection: "row", alignItems: "center", gap: space.md },
  title: {
    flex: 1,
    textAlign: "center",
    fontFamily: fonts.latin,
    fontSize: 24,
    lineHeight: 32,
    color: colors.ink,
  },
  middle: { alignItems: "center", gap: space.md },
  show: { height: 140, justifyContent: "center" },
  chosen: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: space.sm },
  word: { alignItems: "center", maxWidth: 120 },
  meaning: { fontFamily: fonts.latinRegular, fontSize: 16, color: colors.inkSoft },
  said: { width: 200 },
  page: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    gap: space.sm,
    paddingVertical: space.md,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: colors.ink,
  },
  dots: { flexDirection: "row", gap: space.sm },
  dot: { width: 12, height: 12, borderWidth: 2, borderColor: colors.ink },
  here: { backgroundColor: colors.gold },
});
