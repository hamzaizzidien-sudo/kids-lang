import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import { enGB } from "./strings";

export const UI_LANGUAGE = "en-GB";

// UI language (English UK at launch), separate from the target language (CLAUDE.md §7).
void i18n.use(initReactI18next).init({
  lng: "en-GB",
  fallbackLng: "en-GB",
  resources: { "en-GB": { translation: enGB } },
  interpolation: { escapeValue: false },
  returnObjects: true,
});

export default i18n;
