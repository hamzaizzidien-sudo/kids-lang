import {
  useContext,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  type Ref,
} from "react";
import { View } from "react-native";
import Svg, { G, Polygon } from "react-native-svg";
import { CharacterAudioContext } from "./PaperCharacter";

/** Says words in the language being learned. */
export interface ChatterboxController {
  say(audioRef: string): Promise<void>;
}

const FLAP_MS = 110;
/** Shows it "speaking" for at least this long, so there's something to see if sound is off. */
const MIN_TALK_MS = 700;
const INK = "#2B1D16";

type Shape = readonly [points: string, fill: string];
const UPPER: Record<Tint, Shape[]> = {
  bright: [
    ["6,48 28,10 50,48", "#F08A7C"],
    ["28,10 50,22 50,48", "#D9534A"],
    ["94,48 72,10 50,48", "#5FB0DC"],
    ["72,10 50,22 50,48", "#3E8FC4"],
  ],
  gold: [
    ["6,48 28,10 50,48", "#FBDD7A"],
    ["28,10 50,22 50,48", "#E3B23A"],
    ["94,48 72,10 50,48", "#B79ADB"],
    ["72,10 50,22 50,48", "#8E6BBF"],
  ],
};
const LOWER: Record<Tint, Shape[]> = {
  bright: [
    ["8,52 50,52 30,90", "#F7D25F"],
    ["30,90 50,78 50,52", "#E3A92E"],
    ["92,52 50,52 70,90", "#8FCB6B"],
    ["70,90 50,78 50,52", "#5C9E3D"],
  ],
  gold: [
    ["8,52 50,52 30,90", "#4FBDB4"],
    ["30,90 50,78 50,52", "#1E7A72"],
    ["92,52 50,52 70,90", "#F4A093"],
    ["70,90 50,78 50,52", "#D9705F"],
  ],
};

type Tint = "bright" | "gold";

/**
 * The folded-paper fortune teller children open and close like a mouth. It isn't an animal, so it
 * can name any animal, and hearing it always means "this is the new language".
 */
export function Chatterbox({
  size = 72,
  tint = "bright",
  ref,
}: {
  size?: number;
  tint?: Tint;
  ref?: Ref<ChatterboxController>;
}) {
  const play = useContext(CharacterAudioContext);
  const [open, setOpen] = useState(false);
  const flap = useRef<ReturnType<typeof setInterval>>(undefined);
  useEffect(() => () => clearInterval(flap.current), []);

  const controller = useMemo<ChatterboxController>(
    () => ({
      async say(audioRef) {
        clearInterval(flap.current);
        const mine = setInterval(() => setOpen((o) => !o), FLAP_MS);
        flap.current = mine;
        try {
          await Promise.all([play(audioRef), new Promise((r) => setTimeout(r, MIN_TALK_MS))]);
        } finally {
          // Asked to speak again meanwhile: leave the newer word's mouth moving.
          if (flap.current === mine) {
            clearInterval(mine);
            setOpen(false);
          }
        }
      },
    }),
    [play],
  );
  useImperativeHandle(ref, () => controller, [controller]);

  const draw = (shapes: Shape[]) =>
    shapes.map(([points, fill]) => (
      <Polygon key={points} points={points} fill={fill} stroke={fill} strokeWidth={0.6} />
    ));
  return (
    <View
      accessibilityRole="image"
      accessibilityLabel="Chatterbox"
      style={{ width: size, height: size }}
    >
      <Svg width={size} height={size} viewBox="0 -4 100 108">
        {open && <Polygon points="8,50 50,30 92,50 50,72" fill="#7A2E2A" />}
        <G transform={open ? "translate(0 -8)" : undefined}>
          {draw(UPPER[tint])}
          <Polygon points="31,27 37,33 31,40 25,33" fill={INK} />
          <Polygon points="69,27 75,33 69,40 63,33" fill={INK} />
          <Polygon points="30,30 33,30 32,33" fill="#FFFFFF" />
          <Polygon points="68,30 71,30 70,33" fill="#FFFFFF" />
        </G>
        <G transform={open ? "translate(0 9)" : undefined}>{draw(LOWER[tint])}</G>
      </Svg>
    </View>
  );
}
