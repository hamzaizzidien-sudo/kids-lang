/* eslint-disable @typescript-eslint/no-require-imports */
// Minimal stand-in for the Reanimated APIs this app uses. Animations jump to their end value.
const { View } = require("react-native");

const identity = <T>(v: T) => v;
const easing = Object.assign(() => identity, {
  linear: identity,
  quad: identity,
  bounce: identity,
  back: () => identity,
  in: () => identity,
  out: () => identity,
  inOut: () => identity,
  bezier: () => identity,
});
const builder = { springify: () => builder, duration: () => builder, delay: () => builder };

module.exports = {
  __esModule: true,
  default: { View, createAnimatedComponent: identity },
  createAnimatedComponent: identity,
  useSharedValue: (v: unknown) => ({ value: v }),
  useAnimatedStyle: (fn: () => unknown) => fn(),
  useDerivedValue: (fn: () => unknown) => ({ value: fn() }),
  useAnimatedProps: (fn: () => unknown) => fn(),
  useReducedMotion: () => false,
  withTiming: identity,
  withSpring: identity,
  withDelay: (_ms: number, v: unknown) => v,
  withSequence: (...vs: unknown[]) => vs[vs.length - 1],
  withRepeat: identity,
  cancelAnimation: () => undefined,
  interpolate: (_v: number, _from: number[], to: number[]) => to[to.length - 1],
  Extrapolation: { CLAMP: "clamp" },
  Easing: easing,
  ZoomIn: builder,
};
