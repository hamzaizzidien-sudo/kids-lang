import { paperShadow, space } from "@kids-lang/ui";
import { useWindowDimensions } from "react-native";

/** Between the cards in a row. */
export const CARD_GAP = 12;
const LARGEST = 104;

/** A picture card that lets three sit side by side on any phone. */
export function useCardSize(): number {
  const { width } = useWindowDimensions();
  const each = (width - 2 * space.md - 2 * CARD_GAP) / 3 - paperShadow.offset;
  return Math.min(LARGEST, Math.floor(each));
}
