import { expect, test, vi } from "vitest";
import { findSourceWordHints } from "./sourceWordHints";

vi.mock("./translationApi", () => ({
  translateText: async ({ text }: { text: string }) =>
    new Map([["gato", "cat"], ["perro", "dog"], ["jugar", "play"]]).get(text) ?? "",
}));

test("underlines only unique matches in the source", async () => {
  const source = "The cat plays near a dog and another dog.";
  const hints = await findSourceWordHints(
    source, ["gato", "perro", "jugar"], "en-US", "es-ES", new AbortController().signal,
  );
  expect(hints).toEqual([{ start: 4, end: 7 }]);
});
