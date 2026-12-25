import Svg, { Path, Polygon } from "react-native-svg";
import { colors } from "./tokens";

// Icons are cut from the same folded paper as everything else: flat facets, no glyphs or emoji.
interface IconProps {
  size?: number;
  color?: string;
}

const box = (size: number) => ({ width: size, height: size, viewBox: "0 0 24 24" });

export function PlusIcon({ size = 40, color = colors.ink }: IconProps) {
  return (
    <Svg {...box(size)}>
      <Polygon points="9,2 15,2 15,9 22,9 22,15 15,15 15,22 9,22 9,15 2,15 2,9 9,9" fill={color} />
    </Svg>
  );
}

export function GearIcon({ size = 40, color = colors.ink }: IconProps) {
  return (
    <Svg {...box(size)}>
      <Path
        fillRule="evenodd"
        d="M10 1h4l1 4 2 1 3-2 3 3-2 3 1 2 1 0v3l-3 1-1 2 1 3-3 2-3-2-2 1-1 3H8l-1-4-2-1-3 1-2-4 3-2v-2L0 9l2-3 4 1 2-1zM12 8l-4 4 4 4 4-4z"
        fill={color}
      />
    </Svg>
  );
}

export function BackIcon({ size = 40, color = colors.ink }: IconProps) {
  return (
    <Svg {...box(size)}>
      <Polygon points="11,3 11,9 22,9 22,15 11,15 11,21 2,12" fill={color} />
    </Svg>
  );
}

export function NextIcon({ size = 40, color = colors.ink }: IconProps) {
  return (
    <Svg {...box(size)}>
      <Polygon points="7,3 20,12 7,12" fill={color} />
      <Polygon points="7,12 20,12 7,21" fill={color} fillOpacity={0.75} />
    </Svg>
  );
}

/** A folded map: back to the crease path. */
export function MapIcon({ size = 40, color = colors.ink }: IconProps) {
  return (
    <Svg {...box(size)}>
      <Polygon points="2,5 8,3 8,19 2,21" fill={color} />
      <Polygon points="9,3 15,5 15,21 9,19" fill={color} fillOpacity={0.7} />
      <Polygon points="16,5 22,3 22,19 16,21" fill={color} />
    </Svg>
  );
}

/** Two folded arrows chasing each other: practice. */
export function AgainIcon({ size = 40, color = colors.ink }: IconProps) {
  return (
    <Svg {...box(size)}>
      <Polygon points="3,11 3,5 14,5 14,1 21,7 14,13 14,9 7,9 7,11" fill={color} />
      <Polygon
        points="21,13 21,19 10,19 10,23 3,17 10,11 10,15 17,15 17,13"
        fill={color}
        fillOpacity={0.75}
      />
    </Svg>
  );
}

/** A folded tick: this is my answer. */
export function TickIcon({ size = 40, color = colors.ink }: IconProps) {
  return (
    <Svg {...box(size)}>
      <Polygon points="2,13 6,9 10,13 10,21" fill={color} fillOpacity={0.75} />
      <Polygon points="10,13 18,3 22,7 10,21" fill={color} />
    </Svg>
  );
}
