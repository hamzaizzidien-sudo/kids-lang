import i18n from "i18next";
import { initReactI18next } from "react-i18next";

export const UI_LANGUAGE = "en-GB";

// UI language (English UK at launch), separate from the target language (CLAUDE.md §7).
// Every line here is spoken to the child; text is for grown-ups and screen readers.
export const enGB = {
  profiles: { title: "Who's playing?", add: "Add a child", grownUps: "Grown-ups" },
  language: { title: "Which language shall we learn?" },
  world: {
    intro: "Let's explore {{unit}}!",
    soon: "Coming soon",
    home: "Back to players",
    smooth: "Smooth the fold",
    play: "Play lesson {{number}}",
    makeCrease: "Make the crease",
    crease: "Run your finger along the line to make the crease!",
  },
  units: {
    "hello-goodbye": "Hello and goodbye",
    colours: "Colours",
    numbers: "Numbers",
    animals: "Animals",
    family: "Family",
    "food-fruit": "Food and fruit",
    body: "My body",
    clothes: "Clothes",
    toys: "Toys",
    feelings: "Feelings",
  },
  lesson: {
    meet: "Look! This is…",
    meetSaying: "This is how we say…",
    findSaying: "Who is saying…",
    next: "Next",
    finish: "Finish",
    listenTap: "Can you find…",
    shadowMatch: "Whose shadow is this? Find…",
    hideAndSeek: "Somebody is hiding! Where is…",
    whoSaidIt: "Who said this one?",
    whatsMissingLook: "Look carefully! One is folding away.",
    whatsMissing: "What's missing? Find its word!",
    paperPairs: "Find the word and the picture that match!",
    dragMatch: "Listen, and drag each word to its picture!",
    sayIt: "Can you say…",
    sayItTurn: "Your turn! Tap the microphone and say it.",
    correct: ["Yes!", "Well done!", "Brilliant!", "You did it!"],
    oops: "Oops! Try again!",
    exit: "Hold to leave",
  },
  reward: {
    sticker: "You earned a sticker!",
    goodbye: "Bye bye! See you soon!",
    next: "Next",
    home: "Back to the map",
  },
  parent: {
    gateTitle: "Grown-ups only",
    gateQuestion: "Tap the number fifty-seven",
    settings: "Settings",
    language: "Language",
    players: "Players",
    addPlayer: "Add a player",
    nickname: "Nickname",
    nicknameHint: "Please use a nickname, not a real name.",
    avatar: "Character",
    save: "Save",
    delete: "Delete",
    resetProgress: "Reset progress",
    cast: "Cast gallery (dev)",
    done: "Done",
    openAllOn: "All lessons open: on",
    openAllOff: "All lessons open: off",
    openAllHint: "Lessons normally open one at a time, in order. Open them all to look around.",
    captionsOn: "Words on screen: on",
    captionsOff: "Words on screen: off",
    captionsHint: "Shows what the characters say, so a grown-up can read along and help.",
  },
};

void i18n.use(initReactI18next).init({
  lng: "en-GB",
  fallbackLng: "en-GB",
  resources: { "en-GB": { translation: enGB } },
  interpolation: { escapeValue: false },
  returnObjects: true,
});

export default i18n;
