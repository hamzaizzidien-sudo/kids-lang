import { PaperCharacter, type CharacterController } from "@kids-lang/characters";
import {
  LESSONS_A_DAY,
  NEW_REWARDS,
  STARS,
  type Earned as EarnedRewards,
  type Rewards,
} from "@kids-lang/engine";
import { NextBar, SpeechBubble, SpokenLine, TickIcon, colors, space } from "@kids-lang/ui";
import { Redirect, router, useLocalSearchParams } from "expo-router";
import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, View, useWindowDimensions } from "react-native";
import Animated, { ZoomIn } from "react-native-reanimated";
import { PaperArt } from "../content/art";
import { audio, lineRef } from "../lib/audio";
import { Fit } from "../lib/Fit";
import { Screen } from "../lib/Screen";
import { hasReward, useActiveProfile, useApp } from "../lib/store";
import { CLIP, MISSION_ART, STAR } from "../rewards/art";
import { BadgeSticker } from "../rewards/Sticker";
import { ItemArt, LINKS_PER_CLIP, PaperChain, StarCount } from "../rewards/pieces";

/** The best news, in one line. */
function newsFor(rewards: Rewards, earned: EarnedRewards, rest: boolean): string {
  if (rest) return "stars.rest";
  if (earned.special) return "chain.special";
  if (earned.badges.length) return "reward.badge";
  if (earned.link) {
    if (rewards.chain.links === 1 && rewards.chain.finished.length) return "chain.fresh";
    if (earned.held) return "chain.held";
    return earned.clip ? "chain.clip" : "chain.link";
  }
  return earned.missions.length ? "missions.done" : "stars.earned";
}

/** After the celebration: today's stars, and the paper chain. Nothing here can go down. */
export default function Earned() {
  const { t } = useTranslation();
  const { crease } = useLocalSearchParams<{ crease?: string }>();
  const { width } = useWindowDimensions();
  const captions = useApp((s) => s.captions);
  const profile = useActiveProfile();
  const host = useRef<CharacterController>(null);

  const rewards = profile?.rewards ?? NEW_REWARDS;
  const { chain, earned } = rewards;
  const stars = earned.stars + earned.missions.length * STARS.mission;
  const rest =
    Boolean(profile && hasReward(profile, "collections")) &&
    (rewards.today?.lessons ?? 0) >= LESSONS_A_DAY;
  const line = t(newsFor(rewards, earned, rest));
  // Stars stop after a few lessons, and Mina is the one to say so.
  const speaker = rest ? "calm" : "cheerleader";
  const nothing = !stars && !earned.link && !earned.badges.length && !rest;

  useEffect(() => {
    if (nothing) return;
    if (stars) audio.effect("star");
    const link = setTimeout(() => earned.link && audio.effect("link"), 900);
    const talk = setTimeout(() => {
      if (!rest) void host.current?.celebrate();
      void host.current?.talk(lineRef(line, speaker));
    }, 1500);
    return () => {
      clearTimeout(link);
      clearTimeout(talk);
      audio.stop();
    };
    // Once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const next = rewards.boxes
    ? ({ pathname: "/gift", params: { crease } } as const)
    : ({ pathname: "/world", params: crease ? { crease } : {} } as const);
  if (nothing) return <Redirect href={next} />;

  const sinceClip = chain.links % LINKS_PER_CLIP || LINKS_PER_CLIP;
  return (
    <Screen>
      <Fit>
        <View style={styles.middle}>
          {captions && (
            <SpeechBubble below>
              <SpokenLine size={22}>{line}</SpokenLine>
            </SpeechBubble>
          )}
          <PaperCharacter
            ref={host}
            character={speaker}
            mood={rest ? "wave" : "celebrating"}
            size={130}
          />
          {stars > 0 && (
            <View style={styles.stars}>
              {Array.from({ length: stars }, (_, i) => (
                <Animated.View key={i} entering={ZoomIn.delay(200 + i * 60).duration(240)}>
                  <PaperArt facets={STAR} size={stars > 20 ? 26 : 34} />
                </Animated.View>
              ))}
            </View>
          )}
          {earned.missions.length > 0 && (
            <View style={styles.row}>
              {earned.missions.map((id) => (
                <View key={id} testID={`mission-done-${id}`}>
                  <PaperArt facets={MISSION_ART[id]} size={56} />
                  <View style={styles.tick}>
                    <TickIcon size={26} color={colors.tealDark} />
                  </View>
                </View>
              ))}
            </View>
          )}
          {earned.link && (
            <View style={styles.row}>
              <PaperChain
                links={chain.links}
                toCome={LINKS_PER_CLIP - sinceClip}
                adding
                width={Math.min(width - space.md * 2, 420) - 48}
                size={46}
              />
              {/* What the chain is working towards, or has just reached. */}
              <View style={!earned.clip && styles.toCome}>
                <PaperArt facets={CLIP} size={44} />
              </View>
            </View>
          )}
          {(earned.special || earned.badges.length > 0) && (
            <Animated.View entering={ZoomIn.delay(1200)} style={styles.row}>
              {earned.special && <ItemArt item={earned.special} size={84} />}
              {earned.badges.map((id) => (
                <BadgeSticker key={id} id={id} has size={84} />
              ))}
            </Animated.View>
          )}
          <StarCount stars={rewards.stars} />
        </View>
      </Fit>
      <NextBar
        onPress={() => (rewards.boxes ? router.replace(next) : router.dismissTo(next))}
        label={t("reward.next")}
        showLabel={captions}
        testID="earned-next"
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  middle: { alignItems: "center", justifyContent: "center", gap: space.md },
  row: { flexDirection: "row", alignItems: "center", gap: space.sm },
  stars: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", maxWidth: 270 },
  tick: { position: "absolute", right: -8, bottom: -6 },
  toCome: { opacity: 0.3 },
});
