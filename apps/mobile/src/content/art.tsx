import {
  foldTransform,
  pathAt,
  type Box,
  type Cmd,
  type Fold,
  type FoldTransform,
} from "@kids-lang/characters/pure";
import { colors, PaperCard } from "@kids-lang/ui";
import { useEffect, useMemo } from "react";
import { View } from "react-native";
import Animated, {
  Easing,
  useAnimatedProps,
  useReducedMotion,
  useSharedValue,
  withTiming,
  type SharedValue,
} from "react-native-reanimated";
import Svg, { Path, Polygon } from "react-native-svg";
import { UI_LANGUAGE } from "../lib/i18n";
import { concepts, paperArt } from "./index";
import { LivingArt } from "./LivingArt";

export interface PaperFacet {
  points: string;
  fill: string;
}

function facetsOf(art: string): readonly PaperFacet[] {
  const facets = paperArt[art];
  if (!facets) throw new Error(`No art bundled for "${art}"`);
  return facets;
}

export function conceptOf(conceptId: string) {
  const concept = concepts.get(conceptId);
  if (!concept) throw new Error(`Unknown concept "${conceptId}"`);
  return concept;
}

/** The word in the grown-up's own language, e.g. "cat". */
export const meaningOf = (conceptId: string) => conceptOf(conceptId).gloss[UI_LANGUAGE] ?? "";

/** How a child meets it in their own language, e.g. "Look! A cat!". */
export const introOf = (conceptId: string) => conceptOf(conceptId).intro[UI_LANGUAGE] ?? "";

/** Folded paper, drawn flat, or just its shadow. */
export function PaperArt({
  facets,
  size,
  shadow,
  label,
}: {
  facets: readonly PaperFacet[];
  size: number;
  /** Draw a shape in this one colour instead. */
  shadow?: string;
  label?: string;
}) {
  return (
    <View accessibilityLabel={label} style={{ width: size, height: size }}>
      <Svg width={size} height={size} viewBox="0 0 100 100">
        {facets.map(({ points, fill }, i) => {
          const color = shadow ?? fill;
          // The hairline stroke closes the seams between facets.
          return <Polygon key={i} points={points} fill={color} stroke={color} strokeWidth={0.6} />;
        })}
      </Svg>
    </View>
  );
}

/** Any bundled art by its ref: a topic's picture or a finished model. */
export function ArtByRef({ art, ...rest }: { art: string; size: number; shadow?: string }) {
  return <PaperArt facets={facetsOf(art)} {...rest} />;
}

export function ConceptArt({
  conceptId,
  size,
  shadow = false,
}: {
  conceptId: string;
  size: number;
  shadow?: boolean;
}) {
  return (
    <PaperArt
      facets={facetsOf(conceptOf(conceptId).art)}
      size={size}
      shadow={shadow ? colors.ink : undefined}
      label={shadow ? "shadow" : meaningOf(conceptId)}
    />
  );
}

/** How much of a card its picture fills. The rest shows the card's colour. */
const FILL = 0.86;

/** The picture card for a concept. It moves, unless it is a shadow. */
export function ConceptPicture({
  conceptId,
  size = 104,
  color = colors.card,
  shadow,
}: {
  conceptId: string;
  size?: number;
  color?: string;
  shadow?: boolean;
}) {
  return (
    <PaperCard color={color} style={{ width: size, height: size }}>
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
        {shadow ? (
          <ConceptArt conceptId={conceptId} size={size * 0.72} shadow />
        ) : (
          <LivingArt conceptId={conceptId} size={size * FILL} />
        )}
      </View>
    </PaperCard>
  );
}

const AnimatedPath = Animated.createAnimatedComponent(Path);
const FOLDS: Fold[] = ["left", "right", "up", "down"];
/** Share of the whole unfold that one facet takes; the rest is the stagger. */
const FACET_SHARE = 0.4;

/** Art that unfolds facet by facet, the way the characters do. */
export function UnfoldingArt({
  art,
  size,
  durationMs = 1100,
}: {
  art: string;
  size: number;
  durationMs?: number;
}) {
  const reduce = useReducedMotion();
  const t = useSharedValue(reduce ? 1 : 0);
  useEffect(() => {
    if (!reduce) t.value = withTiming(1, { duration: durationMs, easing: Easing.linear });
  }, [durationMs, reduce, t]);
  const facets = useMemo(() => facetsOf(art).map(creased), [art]);
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      {facets.map((facet, i) => (
        <UnfoldingFacet key={i} {...facet} t={t} start={(i / facets.length) * (1 - FACET_SHARE)} />
      ))}
    </Svg>
  );
}

interface CreasedFacet {
  cmds: Cmd[];
  fold: FoldTransform;
  fill: string;
}

function creased({ points, fill }: PaperFacet, index: number): CreasedFacet {
  const corners = points.split(" ").map((p) => p.split(",").map(Number) as [number, number]);
  const [xs, ys] = [corners.map((c) => c[0]), corners.map((c) => c[1])];
  const box: Box = {
    x0: Math.min(...xs),
    y0: Math.min(...ys),
    x1: Math.max(...xs),
    y1: Math.max(...ys),
  };
  const cmds: Cmd[] = corners.map(([x, y], i) => ({ c: i ? "L" : "M", x, y }));
  return {
    cmds: [...cmds, { c: "Z" }],
    fold: foldTransform(FOLDS[index % FOLDS.length]!, box),
    fill,
  };
}

function UnfoldingFacet({
  cmds,
  fold,
  fill,
  t,
  start,
}: CreasedFacet & { t: SharedValue<number>; start: number }) {
  const props = useAnimatedProps(() => {
    const open = Math.min(1, Math.max(0, (t.value - start) / FACET_SHARE));
    return { d: pathAt(cmds, fold, 1 - (1 - open) ** 3), opacity: open > 0 ? 1 : 0 };
  });
  return <AnimatedPath animatedProps={props} fill={fill} stroke={fill} strokeWidth={0.6} />;
}
