import type { BadgeId } from "@kids-lang/engine";
import { enGB } from "../lib/strings";

const { badges, units } = enGB;

/** What Nilo says a special sticker is for, whether or not the child has it yet. */
export function badgeLine(id: BadgeId): string {
  const [kind, value = ""] = id.split(".");
  if (kind === "topic") {
    return badges.topic.replace("{{unit}}", units[value as keyof typeof units] ?? value);
  }
  if (kind === "shiny") return badges.shiny;
  return badges[kind as "words" | "chain"].replace(
    "{{number}}",
    badges.numbers[value as "5"] ?? value,
  );
}
