import { useEffect } from "react";
import {
  Easing,
  cancelAnimation,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";

const FOREVER_MS = 3_600_000;

/** Milliseconds of movement so far, which can be paused. It stands still with reduced motion. */
export function useClock(running: boolean) {
  const still = useReducedMotion();
  const clock = useSharedValue(0);
  useEffect(() => {
    if (!running || still) return;
    clock.value = withTiming(clock.value + FOREVER_MS, {
      duration: FOREVER_MS,
      easing: Easing.linear,
    });
    return () => cancelAnimation(clock);
  }, [clock, running, still]);
  return { clock, still };
}
