import { expect, it } from "vitest";
import { speechLanguageName, speechLanguages } from "@/common/data/speechLanguages";
import { uiMessages } from "@/common/data/uiMessages";
import { uiLanguages } from "./uiLocaleStore";

it("matches the supported speech languages without changing their codes", () => {
  expect(uiLanguages.map(({ id }) => id).sort()).toEqual(
    speechLanguages.map(({ code }) => code.split("-")[0]).sort(),
  );
});

it.each(uiLanguages)("provides $name labels, placeholders and language names", ({ id, name }) => {
  expect(uiMessages[id].settings).toBe({
    ja: "設定", en: "Settings", zh: "设置", ko: "설정", de: "Einstellungen",
    es: "Ajustes", fr: "Réglages", it: "Impostazioni", ru: "Настройки",
  }[id]);
  expect(name.trim()).not.toBe("");
  for (const [key, value] of Object.entries(uiMessages[id])) {
    expect(value.trim()).not.toBe("");
    expect(value.match(/\{\w+\}/g)).toEqual(uiMessages.ja[key as keyof typeof uiMessages.ja].match(/\{\w+\}/g));
  }
  const names = speechLanguages.map(({ code }) => speechLanguageName(code, id));
  expect(new Set(names).size).toBe(speechLanguages.length);
  if (id !== "ja") expect(names).not.toContain("英語");
});
