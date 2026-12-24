import { colors } from "@kids-lang/ui";
import { useEffect } from "react";
import Animated, {
  useAnimatedProps,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import Svg, { G, Line, Polygon } from "react-native-svg";
import { lit, mix, type Point, type Stretch } from "./geometry";

const AnimatedG = Animated.createAnimatedComponent(G);
const FOLD_MS = 900;
/** How much colour shows before a stretch is folded, and how sharply it is shaded. */
const FLAT = { colour: 0.34, shading: 0.16 };
const FOLDED_SHADING = 0.62;

/** The paper under a topic. Flat and pale where it's still to fold, creased and bright where done. */
export function Sheet({
  stretches,
  papers,
  folded,
  width,
  height,
}: {
  stretches: Stretch[];
  papers: readonly [string, ...string[]];
  folded: readonly boolean[];
  width: number;
  height: number;
}) {
  const paperOf = (i: number) => {
    const place = (i / Math.max(1, stretches.length - 1)) * (papers.length - 1);
    const [a, b] = [papers[Math.floor(place)]!, papers[Math.ceil(place)]!];
    return mix(a, b, place - Math.floor(place));
  };
  return (
    <Svg width={width} height={height}>
      {stretches.map((stretch, i) => (
        <Paper key={i} stretch={stretch} paper={paperOf(i)} folded={folded[i] ?? false} />
      ))}
      {stretches.map((stretch, i) => (
        <Crease key={i} {...stretch} paper={paperOf(i)} folded={folded[i] ?? false} />
      ))}
    </Svg>
  );
}

function useFold(folded: boolean) {
  const reduce = useReducedMotion();
  const t = useSharedValue(folded ? 1 : 0);
  useEffect(() => {
    t.value = reduce ? Number(folded) : withTiming(Number(folded), { duration: FOLD_MS });
  }, [folded, reduce, t]);
  return useAnimatedProps(() => ({ opacity: t.value }));
}

function Paper({ stretch, paper, folded }: { stretch: Stretch; paper: string; folded: boolean }) {
  const props = useFold(folded);
  const pale = mix(colors.paper, paper, FLAT.colour);
  const draw = (color: string, shading: number) =>
    stretch.facets.map(({ points, light }, i) => {
      const fill = lit(color, light, shading);
      return <Polygon key={i} points={points} fill={fill} stroke={fill} strokeWidth={0.8} />;
    });
  return (
    <>
      {draw(pale, FLAT.shading)}
      {stretch.folds.map(([a, b], i) => (
        <Line
          key={i}
          x1={a.x}
          y1={a.y}
          x2={b.x}
          y2={b.y}
          stroke={mix(pale, colors.ink, 0.2)}
          strokeWidth={1.2}
          strokeDasharray="3 7"
        />
      ))}
      <AnimatedG animatedProps={props}>{draw(paper, FOLDED_SHADING)}</AnimatedG>
    </>
  );
}

/** Dashed like an origami "fold here" line, then a real crease: one lit edge, one in shadow. */
function Crease({
  from,
  to,
  paper,
  folded,
}: {
  from: Point;
  to: Point;
  paper: string;
  folded: boolean;
}) {
  const props = useFold(folded);
  const edge = (offset: number) => ({
    x1: from.x + offset,
    y1: from.y + offset * 0.4,
    x2: to.x + offset,
    y2: to.y + offset * 0.4,
    strokeLinecap: "round" as const,
  });
  return (
    <>
      <Line
        {...edge(0)}
        stroke={colors.ink}
        strokeOpacity={0.5}
        strokeWidth={4}
        strokeDasharray="14 12"
      />
      <AnimatedG animatedProps={props}>
        <Line {...edge(5)} stroke={mix(paper, "#2B2450", 0.42)} strokeWidth={9} />
        <Line {...edge(0)} stroke={mix(paper, "#2B2450", 0.72)} strokeWidth={4} />
        <Line {...edge(-3.5)} stroke="#FFFFFF" strokeWidth={4.5} />
      </AnimatedG>
    </>
  );
}
