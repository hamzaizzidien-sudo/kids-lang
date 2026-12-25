import { fireEvent, render, screen } from "@testing-library/react-native";
import { StyleSheet, Text } from "react-native";
import { ConceptPicture } from "../src/content/art";
import { concepts, paperArt, paperScenes } from "../src/content";
import { Fit } from "../src/lib/Fit";

const layout = (height: number) => ({ nativeEvent: { layout: { height } } });

describe("Fit", () => {
  const scale = () => StyleSheet.flatten(screen.getByTestId("fit").props.style).transform[0].scale;

  it("shrinks what's too tall, and leaves alone what fits", async () => {
    await render(
      <Fit>
        <Text>hi</Text>
      </Fit>,
    );
    await fireEvent(screen.getByTestId("fit-room"), "layout", layout(300));
    await fireEvent(screen.getByTestId("fit"), "layout", layout(400));
    expect(scale()).toBe(0.75);
    await fireEvent(screen.getByTestId("fit"), "layout", layout(200));
    expect(scale()).toBe(1);
  });
});

describe("moving pictures", () => {
  it("has a scene and a still for every word", () => {
    for (const { art } of concepts.values()) {
      expect(paperScenes[art]).toBeDefined();
      expect(paperArt[art]!.length).toBeGreaterThan(0);
    }
  });

  it.each(["greeting.goodbye", "greeting.sorry", "animal.cat"])("draws %s", async (id) => {
    await render(<ConceptPicture conceptId={id} />);
    expect(screen.getAllByLabelText(concepts.get(id)!.gloss["en-GB"]!).length).toBeGreaterThan(0);
  });
});
