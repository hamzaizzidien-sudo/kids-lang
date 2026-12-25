import type { Chain } from "@kids-lang/engine";
import { colors, fonts, space } from "@kids-lang/ui";
import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, Text, View } from "react-native";
import Animated, { ZoomIn } from "react-native-reanimated";
import Svg, { G, Polygon } from "react-native-svg";
import { PaperArt } from "../content/art";
import { CLIP, PATTERNS, STAR, isPaper, linkFacets, pieceArt } from "./art";

/** How many stars the child has. The number is for grown-ups: the child sees the star. */
export function StarCount({ stars, size = 40 }: { stars: number; size?: number }) {
  const { t } = useTranslation();
  return (
    <View style={styles.count} accessibilityLabel={t("stars.label", { number: stars })}>
      <PaperArt facets={STAR} size={size} />
      <Text style={styles.number} testID="stars">
        {stars}
      </Text>
    </View>
  );
}

/** A sheet of patterned paper. */
export function Patterned({
  paper,
  width,
  height,
  tile = 96,
}: {
  paper: string;
  width: number;
  height: number;
  tile?: number;
}) {
  const { base, tile: facets } = PATTERNS[paper]!;
  const [across, down] = [Math.ceil(width / tile), Math.ceil(height / tile)];
  return (
    <Svg width={width} height={height} style={{ backgroundColor: base }}>
      {Array.from({ length: across * down }, (_, i) => (
        <G
          key={i}
          transform={`translate(${(i % across) * tile} ${Math.floor(i / across) * tile}) scale(${tile / 100})`}
        >
          {facets.map(({ points, fill }) => (
            <Polygon key={points} points={points} fill={fill} />
          ))}
        </G>
      ))}
    </Svg>
  );
}

/** A paper or a piece of scenery, small. */
export function ItemArt({ item, size }: { item: string; size: number }) {
  if (!isPaper(item)) return <PaperArt facets={pieceArt(item)} size={size} />;
  return (
    <View style={[styles.swatch, { width: size, height: size }]}>
      <Patterned paper={item} width={size} height={size} tile={size / 1.6} />
    </View>
  );
}

/** Links overlap, so they look threaded through each other. */
const OVERLAP = 0.64;
/** One paper clip for every this many links. */
export const LINKS_PER_CLIP = 7;

/** A paper chain, hanging between two corners. Long ones show their newest links. */
export function PaperChain({
  links,
  clips = 0,
  width,
  size,
  sag = 0.7,
  toCome = 0,
  adding = false,
}: Pick<Chain, "links"> & {
  clips?: number;
  width: number;
  size: number;
  /** How far the middle hangs down, in links. */
  sag?: number;
  /** Faint links up to the next paper clip. */
  toCome?: number;
  /** The last link has just been added. */
  adding?: boolean;
}) {
  const { t } = useTranslation();
  const step = size * OVERLAP;
  const room = Math.max(1, Math.floor((width - size) / step) + 1 - toCome);
  const shown = Math.min(links, room);
  const count = shown + toCome;
  const left = (width - size - (count - 1) * step) / 2;
  const first = links - shown;
  const facets = useMemo(
    () => Array.from({ length: count }, (_, i) => linkFacets(first + i)),
    [count, first],
  );
  const drop = (i: number) => {
    const across = count > 1 ? (i / (count - 1)) * 2 - 1 : 0;
    return (1 - across * across) * sag * size;
  };
  return (
    <View
      style={{ width, height: size * (1 + sag) }}
      accessibilityLabel={t("chain.label", { number: links })}
      testID="chain"
    >
      {facets.map((art, i) => (
        <Animated.View
          key={first + i}
          entering={adding && i === shown - 1 ? ZoomIn.delay(700).duration(420) : undefined}
          style={[styles.at, { left: left + i * step, top: drop(i) }, i >= shown && styles.toCome]}
        >
          <PaperArt facets={art} size={size} />
        </Animated.View>
      ))}
      {Array.from({ length: Math.min(clips, shown) }, (_, i) => (
        <View
          key={`clip${i}`}
          style={[styles.at, { left: left + (i + 0.9) * step, top: drop(i) + size * 0.62 }]}
        >
          <PaperArt facets={CLIP} size={size * 0.72} />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  count: { flexDirection: "row", alignItems: "center", gap: space.xs },
  number: { fontFamily: fonts.latin, fontSize: 24, lineHeight: 32, color: colors.ink },
  swatch: { borderRadius: 8, borderWidth: 2, borderColor: colors.ink, overflow: "hidden" },
  at: { position: "absolute" },
  toCome: { opacity: 0.22 },
});
