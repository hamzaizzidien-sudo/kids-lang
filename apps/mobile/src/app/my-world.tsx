import { PaperCharacter, type CharacterController } from "@kids-lang/characters";
import { longestChain, priceOf } from "@kids-lang/engine";
import {
  BigButton,
  NextBar,
  PaperCard,
  SpokenLine,
  colors,
  fonts,
  radius,
  space,
} from "@kids-lang/ui";
import { Redirect, router } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { GestureDetector, usePanGesture } from "react-native-gesture-handler";
import Animated, { ZoomIn, useAnimatedStyle, useSharedValue } from "react-native-reanimated";
import Svg, { Polygon } from "react-native-svg";
import { PaperArt } from "../content/art";
import { audio, lineRef } from "../lib/audio";
import { Screen } from "../lib/Screen";
import { useActiveProfile, useApp, type Place } from "../lib/store";
import { SHOP, STAR, isPaper, pieceArt } from "../rewards/art";
import { ItemArt, LINKS_PER_CLIP, PaperChain, Patterned, StarCount } from "../rewards/pieces";

const PIECE = 104;
const THUMB = 62;
/** Where a new piece lands: high things in the sky, the rest on the grass. */
const LANDS: Record<string, Place> = {
  "scenery.sun": { x: 0.18, y: 0.46 },
  "scenery.cloud": { x: 0.72, y: 0.34 },
  "scenery.crane": { x: 0.45, y: 0.42 },
  "scenery.mountain": { x: 0.76, y: 0.6 },
  "scenery.tree": { x: 0.36, y: 0.64 },
  "scenery.boat": { x: 0.5, y: 0.82 },
  "scenery.tulips": { x: 0.72, y: 0.84 },
  "scenery.mushrooms": { x: 0.88, y: 0.74 },
};
const MIDDLE: Place = { x: 0.5, y: 0.6 };
const within = (v: number) => Math.max(0.08, Math.min(0.92, v));

type Line = "intro" | "want" | "soon" | "yours";

/** The child's own paper world: their chain hangs across it, and stars fill it. */
export default function MyWorld() {
  const { t } = useTranslation();
  const captions = useApp((s) => s.captions);
  const { buy, setWorld } = useApp();
  const profile = useActiveProfile();
  const [scene, setScene] = useState({ width: 0, height: 0 });
  const [trying, setTrying] = useState<string>();
  const [line, setLine] = useState<Line>("intro");
  const tamu = useRef<CharacterController>(null);

  const say = (next: Line) => {
    setLine(next);
    void tamu.current?.talk(lineRef(t(`myWorld.${next}`), "explorer"));
  };
  useEffect(() => {
    const timer = setTimeout(() => say("intro"), 1000);
    return () => {
      clearTimeout(timer);
      audio.stop();
    };
    // Once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!profile) return <Redirect href="/" />;
  const { rewards, world } = profile;
  const { stars, items, chain } = rewards;
  const owned = (item: string) => items.includes(item);
  const canGet = trying !== undefined && stars >= priceOf(trying);
  const paper = trying && isPaper(trying) ? trying : world.paper;
  const longest = longestChain(chain);
  // The special papers join the tray once the chain has unlocked them.
  const tray = [...items.filter((id) => !SHOP.includes(id)), ...SHOP];

  const put = (item: string) => {
    if (isPaper(item)) return setWorld({ ...world, paper: item });
    setWorld({ ...world, places: { ...world.places, [item]: LANDS[item] ?? MIDDLE } });
  };
  const tap = (item: string) => {
    if (!owned(item)) {
      setTrying(item);
      return say(stars >= priceOf(item) ? "want" : "soon");
    }
    setTrying(undefined);
    audio.effect("flap");
    if (isPaper(item) && world.paper === item) return setWorld({ ...world, paper: undefined });
    if (!isPaper(item) && world.places[item]) {
      const places = { ...world.places };
      delete places[item];
      return setWorld({ ...world, places });
    }
    put(item);
  };
  const get = () => {
    if (!trying || !canGet) return;
    buy(trying);
    put(trying);
    setTrying(undefined);
    audio.effect("sticker");
    say("yours");
  };

  return (
    <Screen>
      <View
        style={styles.scene}
        onLayout={(e) => setScene(e.nativeEvent.layout)}
        accessibilityLabel={t("myWorld.title")}
        testID="my-world"
      >
        {scene.width > 0 && (
          <>
            {paper && (
              <View style={StyleSheet.absoluteFill} testID={`sky-${paper}`}>
                <Patterned paper={paper} {...scene} />
              </View>
            )}
            <Svg
              width="100%"
              height="38%"
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
              style={styles.ground}
            >
              <Polygon points="0,30 30,8 62,26 100,4 100,100 0,100" fill="#8CCB76" />
              <Polygon points="0,30 30,8 40,60 0,70" fill="#A9D98B" />
              <Polygon points="62,26 100,4 100,56 74,64" fill="#7CBF67" />
              <Polygon points="0,70 40,60 74,64 100,56 100,100 0,100" fill="#6BB06F" />
            </Svg>
            <View style={styles.chain} pointerEvents="none">
              <PaperChain
                links={chain.links}
                clips={chain.clips}
                toCome={Math.max(0, LINKS_PER_CLIP - chain.links)}
                width={scene.width}
                size={scene.width > 500 ? 44 : 34}
              />
              {longest > chain.links && (
                <View style={styles.finished}>
                  <PaperChain links={longest} width={scene.width * 0.8} size={20} sag={0.5} />
                </View>
              )}
            </View>
            {Object.entries(world.places).map(([item, place]) => (
              <Piece
                key={item}
                item={item}
                place={place}
                scene={scene}
                label={t(`items.${item}`)}
                onMove={(to) => setWorld({ ...world, places: { ...world.places, [item]: to } })}
              />
            ))}
            {trying && !isPaper(trying) && (
              <View
                pointerEvents="none"
                style={[styles.trying, placed(LANDS[trying] ?? MIDDLE, scene)]}
              >
                <PaperArt facets={pieceArt(trying)} size={PIECE} />
              </View>
            )}
          </>
        )}
        <View style={styles.tamu} pointerEvents="box-none">
          <PaperCharacter ref={tamu} character="explorer" size={84} />
        </View>
      </View>

      <View style={styles.bar}>
        <StarCount stars={stars} />
        <View style={styles.said}>
          {canGet ? (
            <Animated.View entering={ZoomIn.duration(220)}>
              <BigButton
                onPress={get}
                label={t("myWorld.get")}
                size={64}
                color={colors.gold}
                testID="get-it"
              >
                <View style={styles.price}>
                  {captions && <Text style={styles.get}>{t("myWorld.get")}</Text>}
                  <PaperArt facets={STAR} size={34} />
                  <Text style={styles.get}>{priceOf(trying)}</Text>
                </View>
              </BigButton>
            </Animated.View>
          ) : (
            captions && <SpokenLine size={17}>{t(`myWorld.${line}`)}</SpokenLine>
          )}
        </View>
      </View>

      <ScrollView horizontal style={styles.tray} contentContainerStyle={styles.items}>
        {tray.map((item) => {
          const mine = owned(item);
          const inUse = world.paper === item || Boolean(world.places[item]);
          const color = inUse ? colors.leaf : item === trying ? "#FCE9B8" : colors.card;
          return (
            <Pressable
              key={item}
              onPress={() => tap(item)}
              accessibilityRole="button"
              accessibilityLabel={t(`items.${item}`)}
              testID={`item-${item}`}
            >
              <PaperCard color={color} style={styles.item}>
                <ItemArt item={item} size={THUMB} />
                <View style={styles.saving}>
                  {!mine && <Saving stars={stars} price={priceOf(item)} />}
                </View>
              </PaperCard>
            </Pressable>
          );
        })}
      </ScrollView>
      <NextBar
        onPress={() => router.dismissTo("/world")}
        label={t("myWorld.map")}
        showLabel={captions}
        testID="my-world-next"
      />
    </Screen>
  );
}

/** How close the child is to a thing, without needing to read the price. */
function Saving({ stars, price }: { stars: number; price: number }) {
  return (
    <>
      <PaperArt facets={STAR} size={18} />
      <View style={styles.track}>
        <View style={[styles.saved, { width: `${Math.min(1, stars / price) * 100}%` }]} />
      </View>
    </>
  );
}

interface Size {
  width: number;
  height: number;
}
const placed = ({ x, y }: Place, { width, height }: Size) => ({
  left: x * width - PIECE / 2,
  top: y * height - PIECE / 2,
  // Things lower down stand in front.
  zIndex: Math.round(y * 100),
});

/** A piece of scenery the child can drag about. */
function Piece({
  item,
  place,
  scene,
  label,
  onMove,
}: {
  item: string;
  place: Place;
  scene: Size;
  label: string;
  onMove: (to: Place) => void;
}) {
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const pan = usePanGesture({
    runOnJS: true,
    minDistance: 4,
    onUpdate: (e) => {
      x.value = e.translationX;
      y.value = e.translationY;
    },
    onDeactivate: (e) => {
      x.value = 0;
      y.value = 0;
      onMove({
        x: within(place.x + e.translationX / scene.width),
        y: within(place.y + e.translationY / scene.height),
      });
    },
  });
  const moving = useAnimatedStyle(() => ({
    transform: [{ translateX: x.value }, { translateY: y.value }],
  }));
  return (
    <GestureDetector gesture={pan}>
      <Animated.View
        style={[styles.piece, placed(place, scene), moving]}
        accessibilityLabel={label}
        testID={`piece-${item}`}
      >
        <PaperArt facets={pieceArt(item)} size={PIECE} />
      </Animated.View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  scene: {
    flex: 1,
    overflow: "hidden",
    borderRadius: radius.card,
    borderWidth: 2,
    borderColor: colors.ink,
    backgroundColor: colors.sky,
  },
  ground: { position: "absolute", left: 0, bottom: 0 },
  chain: { position: "absolute", top: 4, left: 0, right: 0, alignItems: "center" },
  finished: { marginTop: -14 },
  piece: { position: "absolute", width: PIECE, height: PIECE },
  trying: { position: "absolute", opacity: 0.6 },
  tamu: { position: "absolute", left: 2, bottom: 2, zIndex: 200 },
  bar: { flexDirection: "row", alignItems: "center", gap: space.md, minHeight: 70 },
  said: { flex: 1, alignItems: "center" },
  price: { flexDirection: "row", alignItems: "center", gap: space.sm },
  get: { fontFamily: fonts.latin, fontSize: 24, lineHeight: 32, color: colors.ink },
  tray: { flexGrow: 0, marginHorizontal: -space.md },
  items: { gap: space.sm, paddingHorizontal: space.md, paddingBottom: 6 },
  item: { padding: 6, gap: 4 },
  saving: { flexDirection: "row", alignItems: "center", gap: 3, height: 18 },
  track: {
    flex: 1,
    height: 10,
    borderWidth: 1.5,
    borderColor: colors.ink,
    backgroundColor: colors.paper,
  },
  saved: { height: "100%", backgroundColor: colors.gold },
});
