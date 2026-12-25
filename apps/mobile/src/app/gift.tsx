import { PaperCharacter, type CharacterController } from "@kids-lang/characters";
import { giftsFor, type Gift, type Rewards } from "@kids-lang/engine";
import { NextBar, SpeechBubble, SpokenLine, space } from "@kids-lang/ui";
import { Redirect, router, useLocalSearchParams } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, View, useWindowDimensions } from "react-native";
import Animated, { ZoomIn } from "react-native-reanimated";
import { PaperArt } from "../content/art";
import { audio, lineRef } from "../lib/audio";
import { Confetti } from "../lib/Confetti";
import { Fit } from "../lib/Fit";
import { Screen } from "../lib/Screen";
import { useActiveProfile, useApp } from "../lib/store";
import { CLIP, SHOP, STAR, boxFacets } from "../rewards/art";
import { ItemArt } from "../rewards/pieces";

type Params = { crease?: string };

/** Three gift boxes: the child unfolds one. Every box holds something good. */
export default function GiftScreen() {
  const { crease } = useLocalSearchParams<Params>();
  const profile = useActiveProfile();
  /** Goes up if there's another box to open. */
  const [turn, setTurn] = useState(0);
  const [start] = useState(profile?.rewards.boxes ?? 0);
  const toMap = { pathname: "/world", params: crease ? { crease } : {} } as const;
  if (!profile || !start) return <Redirect href={toMap} />;
  const onNext = () => (profile.rewards.boxes ? setTurn(turn + 1) : router.dismissTo(toMap));
  return <Boxes key={turn} rewards={profile.rewards} onNext={onNext} />;
}

/** The same boxes for the same rewards, so leaving and coming back changes nothing. */
const seedOf = ({ stars, items, chain }: Rewards) =>
  stars * 31 + items.length * 7 + chain.links * 101;

function Boxes({ rewards, onNext }: { rewards: Rewards; onNext: () => void }) {
  const { t } = useTranslation();
  const { width } = useWindowDimensions();
  const captions = useApp((s) => s.captions);
  const openBox = useApp((s) => s.openBox);
  const zuzu = useRef<CharacterController>(null);
  const [gifts] = useState(() => giftsFor(rewards, SHOP, seedOf(rewards)));
  const [picked, setPicked] = useState<number>();
  const gift = picked === undefined ? undefined : gifts[picked];
  const line = t(`box.${gift?.kind ?? "pick"}`);
  const size = Math.min(120, (width - space.md * 2 - space.sm * 2) / 3);

  useEffect(() => {
    const timer = setTimeout(
      () => {
        if (gift) void zuzu.current?.celebrate();
        void zuzu.current?.talk(lineRef(line, "cheerleader"));
      },
      gift ? 1300 : 900,
    );
    return () => clearTimeout(timer);
  }, [gift, line]);
  useEffect(() => () => audio.stop(), []);

  const pick = (i: number) => {
    if (gift) return;
    audio.stop();
    audio.effect("unfold");
    audio.effect("sticker");
    setPicked(i);
    openBox(gifts[i]!);
  };

  return (
    <Screen>
      {gift && <Confetti />}
      <Fit>
        <View style={styles.middle}>
          {captions && (
            <SpeechBubble below>
              <SpokenLine size={22}>{line}</SpokenLine>
            </SpeechBubble>
          )}
          <PaperCharacter
            ref={zuzu}
            character="cheerleader"
            mood={gift ? "celebrating" : "wave"}
            size={150}
          />
          <View style={styles.gift}>
            {gift && (
              <Animated.View entering={ZoomIn.delay(250).springify()} testID={`gift-${gift.kind}`}>
                <GiftArt gift={gift} />
              </Animated.View>
            )}
          </View>
          <View style={styles.boxes}>
            {gifts.map((_, i) => (
              <Pressable
                key={i}
                onPress={() => pick(i)}
                disabled={Boolean(gift)}
                accessibilityRole="button"
                accessibilityLabel={t("box.label", { number: i + 1 })}
                style={gift && i !== picked && styles.other}
                testID={`gift-box-${i}`}
              >
                <PaperArt facets={boxFacets(i, i === picked)} size={size} />
              </Pressable>
            ))}
          </View>
        </View>
      </Fit>
      <NextBar
        onPress={onNext}
        visible={Boolean(gift)}
        label={t("reward.next")}
        showLabel={captions}
        testID="gift-next"
      />
    </Screen>
  );
}

function GiftArt({ gift }: { gift: Gift }) {
  if (gift.kind === "item") return <ItemArt item={gift.item} size={130} />;
  if (gift.kind === "clip") return <PaperArt facets={CLIP} size={130} />;
  return (
    <View style={styles.stars}>
      {Array.from({ length: gift.stars }, (_, i) => (
        <PaperArt key={i} facets={STAR} size={26} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  middle: { alignItems: "center", justifyContent: "center", gap: space.md },
  gift: { height: 134, justifyContent: "flex-end" },
  boxes: { flexDirection: "row", gap: space.sm },
  other: { opacity: 0.25 },
  stars: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", width: 200 },
});
