import { Chatterbox, PaperCharacter } from "@kids-lang/characters";
import {
  HoldToExit,
  NextBar,
  ReplayAudioButton,
  SpeechBubble,
  SpokenLine,
  colors,
  radius,
  space,
} from "@kids-lang/ui";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, View } from "react-native";
import { ListedWord, Word } from "../lesson/Word";
import { Screen } from "../lib/Screen";
import type { GameProps, PlayingGame } from "./useWordGame";

export interface Size {
  width: number;
  height: number;
}

/** Every game's screen: the word at the top, the game below, and whoever is hosting. */
export function GameFrame({
  play,
  lang,
  captions,
  onLeave,
  onSize,
  children,
}: Pick<GameProps, "lang" | "captions" | "onLeave"> & {
  play: PlayingGame;
  onSize: (scene: Size) => void;
  /** The scene. */
  children: ReactNode;
}) {
  const { t } = useTranslation();
  const { game, round, playing, refs } = play;
  // Room for the word, how to say it and what it means, so the scene never changes size mid-game.
  const tall = captions && Boolean(game.rounds[0]?.prompt.transliteration);
  const caption = (line: string) =>
    captions && (
      <SpeechBubble below>
        <SpokenLine size={20}>{line}</SpokenLine>
      </SpeechBubble>
    );

  return (
    <Screen>
      <View style={styles.top}>
        <HoldToExit onExit={onLeave} label={t("lesson.exit")} />
        <Pressable
          onPress={play.replay}
          style={[styles.word, tall && styles.tall]}
          accessibilityLabel="Chatterbox"
        >
          <Chatterbox ref={refs.chatterbox} size={72} />
          {playing && round && (
            <View style={styles.asks}>
              {round.asks.length > 1 ? (
                round.asks.map((id) => (
                  <ListedWord
                    key={id}
                    word={game.words[id]!}
                    direction={game.direction}
                    lang={lang}
                    meaning={game.misses > 0}
                  />
                ))
              ) : (
                <Word
                  word={round.prompt}
                  direction={game.direction}
                  lang={lang}
                  size={28}
                  meaning={game.misses > 0}
                />
              )}
            </View>
          )}
        </Pressable>
        <ReplayAudioButton size={64} onPress={play.replay} />
      </View>

      <View style={styles.scene} testID="scene" onLayout={(e) => onSize(e.nativeEvent.layout)}>
        {children}
        {!playing && (
          <View style={styles.host} pointerEvents="none">
            {caption(play.intro)}
            <PaperCharacter ref={refs.nilo} character="guide" mood="wave" size={130} />
          </View>
        )}
        {!round && (
          <View style={styles.host}>
            {caption(play.top)}
            <PaperCharacter
              ref={refs.friend}
              character={play.cheer}
              mood="celebrating"
              size={130}
            />
            <View style={styles.next}>
              <NextBar
                onPress={onLeave}
                label={t("lesson.next")}
                showLabel={captions}
                testID="game-next"
              />
            </View>
          </View>
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: "row", alignItems: "center", gap: space.md },
  word: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: space.sm,
    minHeight: 80,
  },
  tall: { minHeight: 106 },
  asks: { flexShrink: 1 },
  scene: {
    flex: 1,
    overflow: "hidden",
    borderRadius: radius.card,
    borderWidth: 2,
    borderColor: colors.ink,
    backgroundColor: colors.sky,
  },
  host: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: "center",
    gap: space.sm,
    paddingHorizontal: space.md,
  },
  next: { alignSelf: "stretch", paddingBottom: space.md },
});
