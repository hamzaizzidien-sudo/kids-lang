import { colors, PaperCard } from "@kids-lang/ui";
import { View } from "react-native";
import Svg, { Polygon } from "react-native-svg";
import { conceptArt, concepts } from "./index";

// PLACEHOLDER: units have no world art yet, so draw emoji.
const PLACEHOLDER_EMOJI: Record<string, string> = {
  "unit.animals": "🦁",
  "unit.hello-goodbye": "👋",
  "unit.colours": "🎨",
  "unit.numbers": "🔢",
  "unit.family": "👪",
  "unit.food-fruit": "🍎",
  "unit.body": "🖐️",
  "unit.clothes": "👕",
  "unit.toys": "🧸",
  "unit.feelings": "😊",
};

export function placeholderEmoji(id: string): string {
  return PLACEHOLDER_EMOJI[id] ?? "⭐";
}

/** A concept drawn in folded paper, or just its shadow. */
export function ConceptArt({
  conceptId,
  size,
  shadow = false,
}: {
  conceptId: string;
  size: number;
  shadow?: boolean;
}) {
  const concept = concepts.get(conceptId);
  if (!concept) throw new Error(`Unknown concept "${conceptId}"`);
  return (
    <View accessibilityLabel={shadow ? "shadow" : conceptId} style={{ width: size, height: size }}>
      <Svg width={size} height={size} viewBox="0 0 100 100">
        {conceptArt[concept.art]!.map(({ points, fill }, i) => {
          const color = shadow ? colors.ink : fill;
          // The hairline stroke closes the seams between facets.
          return <Polygon key={i} points={points} fill={color} stroke={color} strokeWidth={0.6} />;
        })}
      </Svg>
    </View>
  );
}

/** The picture card for a concept. No text: children can't read yet. */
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
        <ConceptArt conceptId={conceptId} size={size * 0.72} shadow={shadow} />
      </View>
    </PaperCard>
  );
}
