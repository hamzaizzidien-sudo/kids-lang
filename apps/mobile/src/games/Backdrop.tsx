import { StyleSheet } from "react-native";
import Svg, { Polygon } from "react-native-svg";
import type { PaperFacet } from "../content/art";

/** Paper behind a whole scene, stretched to fill it. */
export function Backdrop({ facets }: { facets: readonly PaperFacet[] }) {
  return (
    <Svg
      width="100%"
      height="100%"
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
      style={StyleSheet.absoluteFill}
      pointerEvents="none"
    >
      {facets.map(({ points, fill }) => (
        <Polygon key={points} points={points} fill={fill} stroke={fill} strokeWidth={0.3} />
      ))}
    </Svg>
  );
}
