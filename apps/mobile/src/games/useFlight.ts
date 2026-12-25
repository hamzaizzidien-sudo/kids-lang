import { useEffect } from "react";
import {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";

/** Down onto a pad, then up. The game listens and speaks to these beats. */
export const LAND_MS = 280;
export const RISE_MS = 480;
const SETTLE_MS = 620;
/** After this the child can tap again. */
export const FLIGHT_MS = LAND_MS + RISE_MS + 260;
/** The flyer drifts gently down while it waits, and never reaches the ground. */
const DRIFT_MS = 7000;

export interface Landing {
  /** Points from the middle of the scene. */
  x: number;
  /** Points below the resting place. */
  drop: number;
  /** Points above the resting place. */
  rise: number;
  spin: boolean;
  /** 0 on the ground, 1 at the top of the sky. */
  altitude: number;
  /** The last one: come to rest up by the sun, clear of the celebration. */
  last: boolean;
}

const out = Easing.out(Easing.quad);
const inOut = Easing.inOut(Easing.quad);

/** Moves the flyer, and the sky behind it. */
export function useFlight(skyTravel: number) {
  const reduce = useReducedMotion();
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const turn = useSharedValue(0);
  const altitude = useSharedValue(0);
  const bob = useSharedValue(0);

  useEffect(() => {
    if (reduce) return;
    const sway = { duration: 900, easing: inOut };
    bob.value = withRepeat(withSequence(withTiming(1, sway), withTiming(-1, sway)), -1, true);
  }, [bob, reduce]);

  const bounce = ({ x: to, drop, rise, spin, altitude: height, last }: Landing) => {
    if (reduce) {
      altitude.value = height;
      return;
    }
    x.value = withSequence(
      withTiming(to, { duration: LAND_MS, easing: out }),
      withTiming(0, { duration: RISE_MS + SETTLE_MS, easing: inOut }),
    );
    y.value = withSequence(
      withTiming(drop, { duration: LAND_MS, easing: Easing.in(Easing.quad) }),
      withTiming(-rise, { duration: RISE_MS, easing: out }),
      withTiming(last ? -rise * 0.8 : 0, { duration: SETTLE_MS, easing: inOut }),
      ...(last ? [] : [withTiming(drop * 0.3, { duration: DRIFT_MS, easing: Easing.linear })]),
    );
    altitude.value = withDelay(LAND_MS, withTiming(height, { duration: 900, easing: out }));
    if (spin) {
      turn.value = 0;
      turn.value = withDelay(LAND_MS, withTiming(360, { duration: RISE_MS + 160, easing: out }));
    }
  };

  const flyer = useAnimatedStyle(() => ({
    transform: [
      { translateX: x.value },
      { translateY: y.value + bob.value * 7 },
      { rotate: `${turn.value + bob.value * 4}deg` },
    ],
  }));
  const sky = useAnimatedStyle(() => ({
    transform: [{ translateY: altitude.value * skyTravel }],
  }));
  return { bounce, flyer, sky };
}
