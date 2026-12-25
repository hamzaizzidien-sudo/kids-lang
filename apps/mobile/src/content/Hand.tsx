import { colors } from "@kids-lang/ui";
import Svg, { Polygon } from "react-native-svg";

/** A paper hand, showing where to touch. */
export function Hand() {
  return (
    <Svg width={44} height={52} viewBox="0 0 44 52">
      <Polygon points="16,4 24,2 27,26 16,26" fill="#F9CFA3" stroke={colors.ink} />
      <Polygon points="10,24 40,26 36,44 18,46" fill="#E6A268" stroke={colors.ink} />
      <Polygon points="18,44 36,42 38,52 18,52" fill={colors.teal} stroke={colors.ink} />
    </Svg>
  );
}
