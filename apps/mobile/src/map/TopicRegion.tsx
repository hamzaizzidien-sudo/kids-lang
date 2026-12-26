import { PaperCharacter, type CharacterController } from "@kids-lang/characters";
import type { Story, Unit } from "@kids-lang/content-schema";
import { AgainIcon, BigButton, SpeechBubble, SpokenLine, colors, fonts } from "@kids-lang/ui";
import { useMemo, type Ref } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, Text, View } from "react-native";
import { lessons, stories, units } from "../content";
import { ArtByRef, ConceptArt, PaperArt, UnfoldingArt } from "../content/art";
import { CreaseGesture } from "./CreaseGesture";
import { Medallion, type StopState } from "./Medallion";
import { Sheet } from "./Sheet";
import { foldRegion, lessonStops, pathWidth, type Point } from "./geometry";
import { SCENERY, lookOf } from "./scenery";

const STAR = 114;
const BIG_STAR = 132;
const MODEL = 170;
const BELOW_MODEL = 150;
const CLOSED_HEIGHT = 250;
/** Room for Tamu and what's being said. */
const TAMU = 170;
/** Wide screens have room for a second row of scenery at the edges. */
const WIDE = 820;

export const regionHeight = (unit: Unit, width: number) =>
  unit.lessons.length
    ? lessonStops(unit.lessons.length, width).at(-1)!.y + BELOW_MODEL
    : CLOSED_HEIGHT;

interface Pending {
  /** Which lesson was just finished, from 0. */
  lesson: number;
  onCreased: () => void;
}

/** A topic that's open: its lessons along the crease, and the model they fold at the end. */
export function OpenTopic({
  unit,
  width,
  completed,
  current,
  openAll = false,
  pending,
  greeting,
  tamu,
  onPlay,
  scenes = [],
  onWatch,
}: {
  unit: Unit;
  width: number;
  completed: readonly string[];
  /** The lesson the child is up to, if it's in this topic. */
  current?: string;
  openAll?: boolean;
  /** A crease waiting for the child to make it. */
  pending?: Pending;
  /** What Tamu is saying, written out for a grown-up. */
  greeting?: string;
  tamu?: Ref<CharacterController>;
  onPlay: (lessonId: string) => void;
  /** Scenes of the story the child has reached, in order. */
  scenes?: readonly string[];
  onWatch?: (ids: string[]) => void;
}) {
  const { t } = useTranslation();
  const count = unit.lessons.length;
  const height = regionHeight(unit, width);
  const stops = useMemo(() => lessonStops(count, width), [count, width]);
  const stretches = useMemo(() => foldRegion(stops, width, height), [stops, width, height]);
  const look = lookOf(unit.id);

  const isDone = unit.lessons.map((l) => completed.includes(l.id));
  const next = unit.lessons.findIndex((l) => l.id === current);
  const levelDone = !isDone.includes(false) && !pending;
  const creased = isDone.map((done, i) => done && pending?.lesson !== i);
  const reached = isDone[0] || next >= 0;
  const folded = [reached, ...creased, levelDone];
  const model = unit.models[0];
  const modelAt = stops[count]!;
  /** Where the child is now: Tamu waits there. */
  const here = pending ? pending.lesson : next;
  const told = (when: Story["when"]) =>
    stories.filter(
      (s) => scenes.includes(s.id) && s.when === when && (s.unitId ?? units[0]?.id) === unit.id,
    );
  const beside = (p: Point) => width / 2 + (p.x < width / 2 ? 0.27 : -0.27) * pathWidth(width);

  return (
    <View style={{ width, height }}>
      <Sheet
        stretches={stretches}
        papers={look.papers}
        folded={folded}
        width={width}
        height={height}
      />
      <TopicTitle>{t(`units.${unit.id}`)}</TopicTitle>

      {stops.slice(0, count).map((stop, i) => {
        if (i === here || i === here - 1) return null;
        const name = look.scenery[i % look.scenery.length]!;
        const size = 104 + (i % 3) * 14;
        const spots = [{ x: beside(stop), y: stop.y + 46 }];
        if (width > WIDE) {
          spots.push({ x: width * 0.11, y: stop.y - 10 }, { x: width * 0.89, y: stop.y + 60 });
        }
        return spots.map((spot, k) => (
          <Place key={`${i}-${k}`} at={spot} size={size} faded={!creased[i]}>
            <PaperArt facets={SCENERY[name]} size={size} />
          </Place>
        ));
      })}

      {unit.lessons.map(({ id }, i) => {
        const lesson = lessons.get(id)!;
        const big = lesson.kind === "bigFold";
        const size = big ? BIG_STAR : STAR;
        const state: StopState = isDone[i]
          ? "done"
          : (i === next && !pending) || openAll
            ? "next"
            : "locked";
        const quiet = state === "locked";
        return (
          <Place key={id} at={stops[i]!} size={size}>
            <Medallion
              state={state}
              size={size}
              points={big ? 12 : 8}
              label={`${t(`units.${unit.id}`)} ${i + 1}`}
              onPress={() => onPlay(id)}
              testID={`lesson-${id}`}
            >
              {big && model ? (
                <View style={quiet && styles.quiet}>
                  <ArtByRef art={model} size={56} shadow={quiet ? colors.inkSoft : undefined} />
                </View>
              ) : lesson.teaches.length ? (
                lesson.teaches.map((word) => (
                  <View key={word} style={quiet && styles.quiet}>
                    <ConceptArt conceptId={word} size={33} shadow={quiet} />
                  </View>
                ))
              ) : (
                <AgainIcon size={38} color={quiet ? "#B9AFA3" : colors.tealDark} />
              )}
            </Medallion>
          </Place>
        );
      })}

      {model && (
        <Place at={modelAt} size={MODEL}>
          {levelDone ? (
            <UnfoldingArt art={model} size={MODEL} />
          ) : (
            <View style={styles.quiet}>
              <ArtByRef art={model} size={MODEL} shadow="#8D8375" />
            </View>
          )}
        </Place>
      )}

      <StoryButton
        scenes={[...told("opening"), ...told("start")]}
        onWatch={onWatch}
        at={{ top: 12 }}
      />
      <StoryButton scenes={told("end")} onWatch={onWatch} at={{ bottom: 24 }} />

      {here >= 0 && (
        <View
          style={[
            styles.tamu,
            {
              left: Math.min(Math.max(beside(stops[here]!) - TAMU / 2, 6), width - TAMU - 6),
              top: stops[here]!.y - 128,
            },
          ]}
          pointerEvents="box-none"
        >
          {greeting ? (
            <SpeechBubble below>
              <SpokenLine size={15}>{greeting}</SpokenLine>
            </SpeechBubble>
          ) : null}
          <PaperCharacter ref={tamu} character="explorer" size={104} appearDelaySec={0.2} />
        </View>
      )}

      {pending && (
        <CreaseGesture
          key={pending.lesson}
          from={stops[pending.lesson]!}
          to={stops[pending.lesson + 1]!}
          label={t("world.crease")}
          onCreased={pending.onCreased}
        />
      )}
    </View>
  );
}

/** A topic still to come: flat paper, its picture only faintly there. */
export function ClosedTopic({ unit, width, seed }: { unit: Unit; width: number; seed: number }) {
  const { t } = useTranslation();
  const side = seed % 2 ? 0.16 : -0.16;
  const stop = { x: width / 2 + side * pathWidth(width), y: CLOSED_HEIGHT / 2 };
  const look = lookOf(unit.id);
  return (
    <View style={{ width, height: CLOSED_HEIGHT }}>
      <Sheet
        stretches={foldRegion([stop], width, CLOSED_HEIGHT, seed * 7)}
        papers={look.papers}
        folded={[]}
        width={width}
        height={CLOSED_HEIGHT}
      />
      <Place at={{ x: width / 2 - side * 1.9 * pathWidth(width), y: 130 }} size={96} faded>
        <PaperArt facets={SCENERY[look.scenery[0]!]} size={96} />
      </Place>
      <Place at={stop} size={BIG_STAR}>
        <Medallion
          state="locked"
          size={BIG_STAR}
          points={10}
          label={`${t(`units.${unit.id}`)}, ${t("world.soon")}`}
          onPress={() => undefined}
        >
          <View style={styles.soon}>
            <ArtByRef art={unit.worldArt} size={58} />
          </View>
        </Medallion>
      </Place>
      <TopicTitle>{t(`units.${unit.id}`)}</TopicTitle>
    </View>
  );
}

/** Watch a part of the story again. */
function StoryButton({
  scenes,
  at,
  onWatch,
}: {
  scenes: readonly Story[];
  at: { top: number } | { bottom: number };
  onWatch?: (ids: string[]) => void;
}) {
  const { t } = useTranslation();
  const last = scenes.at(-1);
  if (!last) return null;
  return (
    <View style={[styles.story, at]}>
      <BigButton
        onPress={() => onWatch?.(scenes.map((s) => s.id))}
        label={t("story.again")}
        size={64}
        testID={`watch-${last.id}`}
      >
        <ArtByRef art={last.cover} size={48} />
      </BigButton>
    </View>
  );
}

function TopicTitle({ children }: { children: string }) {
  return (
    <View style={styles.title}>
      <Text style={styles.titleText}>{children}</Text>
    </View>
  );
}

function Place({
  at,
  size,
  faded,
  children,
}: {
  at: Point;
  size: number;
  faded?: boolean;
  children: React.ReactNode;
}) {
  return (
    <View
      pointerEvents="box-none"
      style={{
        position: "absolute",
        left: at.x - size / 2,
        top: at.y - size / 2,
        opacity: faded ? 0.3 : 1,
      }}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  title: {
    position: "absolute",
    left: 16,
    top: 16,
    backgroundColor: colors.card,
    borderColor: colors.ink,
    borderWidth: 2,
    borderRadius: 8,
    paddingHorizontal: 12,
  },
  titleText: { fontFamily: fonts.latin, fontSize: 20, lineHeight: 32, color: colors.ink },
  story: { position: "absolute", right: 16 },
  tamu: { position: "absolute", width: TAMU, alignItems: "center" },
  quiet: { opacity: 0.3 },
  soon: { opacity: 0.55 },
});
