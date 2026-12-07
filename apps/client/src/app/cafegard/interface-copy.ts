import type { CafeLanguage } from "./messages";

const fa = {
  enter: "ورود به کافه", retry: "تلاش دوباره", loadingFailed: "بارگذاری کامل نشد.",
  home: "خانه", route: "مسیر سفر", store: "فروشگاه کافه", navigate: "ناوبری کافه",
  chooseStage: "انتخاب مرحله", start: "شروع مرحله", play: "بازی کن", back: "بازگشت",
  continue: "ادامه", nextStage: "مرحلهٔ بعد", done: "سفر کامل شد!",
  locked: "قفل است", current: "مرحلهٔ فعلی", completed: "تکمیل شده", available: "باز",
  level: (number: string) => `مرحلهٔ ${number}`,
  stagePages: (page: string, total: string) => `صفحهٔ ${page} از ${total}`,
  stageRange: (first: string, last: string) => `مرحله‌های ${first} تا ${last}`,
  order: (level: string) => `سفارش مرحلهٔ ${level}`,
  moveCount: (number: string) => `تعداد حرکت‌ها: ${number}`,
  settings: "تنظیمات", sound: "صدا", reduced: "کاهش حرکت", resume: "ادامهٔ بازی",
  restart: "شروع دوباره", stuck: "حرکت مجاز نمانده", extra: "لیوان اضافه",
  offer: "یک لیوان اضافه؟", watch: "دیدن ویدیو", skip: "فعلاً نه", granted: "لیوان اضافه شد",
  adFailed: "ویدیو در دسترس نیست یا پاداش دریافت نشد.",
  pack: "بستهٔ کافه", prices: "مشاهدهٔ قیمت", purchase: "تأیید خرید",
  storeUnavailable: "فروشگاه در این نسخه در دسترس نیست.", purchased: "خرید تأیید شد.",
  purchaseFailed: "خرید تکمیل نشد.", waiting: "در حال بررسی…",
} as const;

const en: { [K in keyof typeof fa]: (typeof fa)[K] extends string ? string : (typeof fa)[K] } = {
  enter: "Enter the Café", retry: "Try Again", loadingFailed: "Couldn’t load the café.",
  home: "Home", route: "Travel Route", store: "Café Shop", navigate: "Café navigation",
  chooseStage: "Choose a Level", start: "Start Level", play: "Play", back: "Back",
  continue: "Continue", nextStage: "Next Level", done: "Journey Complete!",
  locked: "Locked", current: "Current level", completed: "Completed", available: "Available",
  level: number => `Level ${number}`,
  stagePages: (page, total) => `Page ${page} of ${total}`,
  stageRange: (first, last) => `Levels ${first}–${last}`,
  order: level => `Level ${level} Order`,
  moveCount: number => `Moves: ${number}`,
  settings: "Settings", sound: "Sound", reduced: "Reduce Motion", resume: "Resume",
  restart: "Restart", stuck: "No Moves Left", extra: "Extra Glass",
  offer: "One Extra Glass?", watch: "Watch Video", skip: "Not Now", granted: "Glass Added",
  adFailed: "The video is unavailable or no reward was earned.",
  pack: "Café Bundle", prices: "See Prices", purchase: "Confirm Purchase",
  storeUnavailable: "The shop is unavailable in this edition.", purchased: "Purchase confirmed.",
  purchaseFailed: "Purchase was not completed.", waiting: "Checking…",
};

export const interfaceCopy: Record<CafeLanguage, typeof en> = { fa, en };
