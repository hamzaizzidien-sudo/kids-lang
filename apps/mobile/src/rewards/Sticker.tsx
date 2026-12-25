import { type BadgeId, type StickerState } from "@kids-lang/engine";
import { colors, fonts } from "@kids-lang/ui";
import type { ReactNode } from "react";
import { StyleSheet, Text, View } from "react-native";
import { units } from "../content";
import { ArtByRef, ConceptArt, PaperArt } from "../content/art";
import { LivingArt } from "../content/LivingArt";
import { MISSION_ART, STAR, linkFacets } from "./art";
import { Patterned } from "./pieces";

/** The white edge, the paper behind, and a glint on the shiny ones. */
function Backing({ size, shiny, children }: { size: number; shiny: boolean; children: ReactNode }) {
  const edge = Math.max(3, size * 0.05);
  const inner = size - edge * 2;
  return (
    <View style={[styles.sticker, { width: size, height: size, borderRadius: size * 0.2 }]}>
      <View style={[styles.inner, { width: inner, height: inner, borderRadius: size * 0.16 }]}>
        {shiny && (
          <View style={StyleSheet.absoluteFill}>
            <Patterned paper="paper.gold" width={inner} height={inner} tile={inner} />
          </View>
        )}
        {children}
      </View>
      {shiny && (
        <View style={styles.glint}>
          <PaperArt facets={STAR} size={size * 0.3} />
        </View>
      )}
    </View>
  );
}

/** An empty place in the album: only a faint shape of what goes there. */
function Empty({ size, children }: { size: number; children: ReactNode }) {
  return (
    <View style={[styles.empty, { width: size, height: size, borderRadius: size * 0.2 }]}>
      <View style={styles.faint}>{children}</View>
    </View>
  );
}

/** A word's sticker. */
export function WordSticker({
  id,
  state,
  size,
  moving = false,
}: {
  id: string;
  state: StickerState;
  size: number;
  moving?: boolean;
}) {
  if (state === "none") {
    return (
      <Empty size={size}>
        <ConceptArt conceptId={id} size={size * 0.7} shadow />
      </Empty>
    );
  }
  return (
    <Backing size={size} shiny={state === "shiny"}>
      {moving ? (
        <LivingArt conceptId={id} size={size * 0.8} />
      ) : (
        <ConceptArt conceptId={id} size={size * 0.76} />
      )}
    </Backing>
  );
}

/** A special sticker, for a milestone. */
export function BadgeSticker({ id, has, size }: { id: BadgeId; has: boolean; size: number }) {
  const picture = <BadgeArt id={id} size={size * 0.7} />;
  return has ? (
    <Backing size={size} shiny>
      {picture}
    </Backing>
  ) : (
    <Empty size={size}>{picture}</Empty>
  );
}

function BadgeArt({ id, size }: { id: BadgeId; size: number }) {
  const [kind, value] = id.split(".");
  if (kind === "topic") {
    const unit = units.find((u) => u.id === value)!;
    return <ArtByRef art={unit.models[0] ?? unit.worldArt} size={size} />;
  }
  if (kind === "shiny") return <PaperArt facets={STAR} size={size} />;
  return (
    <View style={styles.counted}>
      <PaperArt facets={kind === "words" ? MISSION_ART.say : linkFacets(0)} size={size * 0.72} />
      <Text style={[styles.number, { fontSize: size * 0.36, lineHeight: size * 0.42 }]}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  sticker: {
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FFFFFF",
    borderWidth: 1.5,
    borderColor: "#CFC5B6",
  },
  inner: {
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    backgroundColor: colors.card,
  },
  glint: { position: "absolute", right: -5, top: -5 },
  empty: {
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderStyle: "dashed",
    borderColor: "#8D8375",
    backgroundColor: "#FFFFFF66",
  },
  faint: { opacity: 0.2 },
  counted: { alignItems: "center" },
  number: { fontFamily: fonts.latin, color: colors.ink },
});
