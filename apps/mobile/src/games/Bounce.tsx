import type { ConceptId } from "@kids-lang/content-schema";
import { playRound } from "@kids-lang/engine";
import { space } from "@kids-lang/ui";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import Animated from "react-native-reanimated";
import Svg, { Polygon } from "react-native-svg";
import { PaperArt } from "../content/art";
import { audio } from "../lib/audio";
import { SCENERY } from "../map/scenery";
import { GameFrame } from "./GameFrame";
import { Pad, SPRING_HEIGHT } from "./Pad";
import { PASSING, SKY_FACETS, flyerFor } from "./art";
import { FLIGHT_MS, LAND_MS, RISE_MS, useFlight } from "./useFlight";
import { useWordGame, type GameProps } from "./useWordGame";

const FLYER = 104;
/** Where the flyer rests, from the top of the scene. */
const REST = 0.36;
/** The sky is this many scenes tall. */
const SKY_SCENES = 3;

/** Hear a word, tap its picture, and the paper bird bounces off it, higher each time. */
export function Bounce(props: GameProps) {
  const play = useWordGame(props, ["bounce"]);
  const { game, round, busy, later } = play;
  const [landed, setLanded] = useState<{ pad: ConceptId; times: number }>();
  const [scene, setScene] = useState({ width: 0, height: 0 });
  const { bounce, flyer, sky } = useFlight(scene.height * (SKY_SCENES - 1));
  const padSize = round && round.choices.length > 2 ? Math.min(108, (scene.width - 56) / 3) : 132;

  const land = (pad: ConceptId) => {
    if (busy.current || !round) return;
    busy.current = true;
    play.hush();
    const { correct, perfect, next } = playRound(game, pad);
    const slot = scene.width / round.choices.length;
    const rest = scene.height * REST;
    bounce({
      x: slot * (round.choices.indexOf(pad) + 0.5) - scene.width / 2,
      drop: scene.height - space.md - SPRING_HEIGHT - padSize - FLYER * 0.4 - rest,
      rise: correct ? rest * 0.7 : 0,
      spin: perfect,
      altitude: next.index / game.rounds.length,
      last: next.index === game.rounds.length,
    });
    later(LAND_MS, () => {
      audio.effect("bounce");
      if (correct) audio.effect("right");
      setLanded((was) => ({ pad, times: (was?.times ?? 0) + 1 }));
    });
    later(LAND_MS + RISE_MS, () => {
      play.commit(next);
      if (correct) setLanded(undefined);
    });
    later(FLIGHT_MS, () => {
      busy.current = false;
      if (next.index === next.rounds.length) play.celebrate();
    });
  };

  return (
    <GameFrame {...props} play={play} onSize={setScene}>
      <Animated.View
        style={[styles.sky, { height: scene.height * SKY_SCENES }, sky]}
        pointerEvents="none"
      >
        <Svg width="100%" height="100%" viewBox="0 0 100 900" preserveAspectRatio="none">
          {SKY_FACETS.map(({ points, fill }) => (
            <Polygon key={points} points={points} fill={fill} stroke={fill} strokeWidth={0.4} />
          ))}
        </Svg>
        {PASSING.map(({ name, x, at, size }) => (
          <View
            key={`${name}-${at}`}
            style={{
              position: "absolute",
              left: x * scene.width - size / 2,
              bottom: at * scene.height * SKY_SCENES - size / 2,
            }}
          >
            <PaperArt facets={SCENERY[name]} size={size} />
          </View>
        ))}
      </Animated.View>

      <Animated.View
        style={[styles.flyer, { top: scene.height * REST - FLYER / 2 }, flyer]}
        pointerEvents="none"
      >
        <PaperArt facets={flyerFor(Object.keys(props.start.words))} size={FLYER} />
      </Animated.View>

      {play.playing && round && (
        <View style={styles.pads} pointerEvents="box-none">
          {round.choices.map((id) => (
            <View key={`${game.index}-${id}`} style={styles.slot} pointerEvents="box-none">
              <Pad
                conceptId={id}
                size={padSize}
                landed={landed?.pad === id ? landed.times : 0}
                wiggle={game.misses > 0 && id === round.answer}
                hand={play.help && id === round.answer}
                onPress={() => land(id)}
              />
            </View>
          ))}
        </View>
      )}
    </GameFrame>
  );
}

const styles = StyleSheet.create({
  sky: { position: "absolute", left: 0, right: 0, bottom: 0 },
  flyer: { position: "absolute", left: 0, right: 0, alignItems: "center" },
  pads: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: "row",
    paddingBottom: space.md,
  },
  slot: { flex: 1, alignItems: "center" },
});
