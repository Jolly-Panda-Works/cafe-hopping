import type { Color } from "@/modules/home/mini-games/color-sort/api/dto";

export type CafeLanguage = "fa" | "en";

const persian = {
  title: "کافه‌گردی",
  firstOrder: "اولین سفارش",
  loading: "آماده‌سازی کافه…",
  objective: "رنگ‌ نوشیدنی‌ها را در لیوان‌های جدا جمع کن.",
  lobby: "لابی",
  board: "لیوان‌های مرحله",
  glass: "لیوان",
  empty: "خالی",
  complete: "کامل",
  separator: "، ",
  guide: "اول لیوان مبدأ را انتخاب کن.",
  destination: "حالا یک لیوان خالی یا با رنگ بالایی یکسان را انتخاب کن.",
  chooseFilled: "اول یک لیوان رنگی را بردار.",
  full: "این لیوان پر است. مقصد دیگری را انتخاب کن.",
  pouring: "در حال ریختن نوشیدنی…",
  glassComplete: "یک لیوان کامل شد! لیوان بعدی را انتخاب کن.",
  noMoves: "حرکت مجازی باقی نمانده. مرحله را از نو شروع کن.",
  victory: "سفارش آماده شد!",
  colors: { apple: "قرمز", pear: "زرد", grapes: "بنفش", lime: "سبز", orange: "نارنجی", blue: "آبی", cyan:"فیروزه‌ای", pink:"صورتی" } satisfies Record<Color, string>,
};

const english: typeof persian = {
  title: "Café Hopping",
  firstOrder: "First Order",
  loading: "Getting the café ready…",
  objective: "Sort each color into its own glass.",
  lobby: "Lobby",
  board: "Puzzle glasses",
  glass: "Glass",
  empty: "empty",
  complete: "complete",
  separator: ", ",
  guide: "Choose a glass to pour from.",
  destination: "Choose an empty glass or one with the same top color.",
  chooseFilled: "Choose a glass with a drink in it first.",
  full: "That glass is full. Choose a different one.",
  pouring: "Pouring…",
  glassComplete: "One glass complete! Choose the next glass.",
  noMoves: "No moves left. Restart the level to try again.",
  victory: "Order Ready!",
  colors: { apple: "red", pear: "yellow", grapes: "purple", lime: "green", orange: "orange", blue: "blue", cyan:"turquoise", pink:"pink" },
};

export const cafeMessages = { fa: persian, en: english };
export const cafeNumbers = { fa: new Intl.NumberFormat("fa-IR"), en: new Intl.NumberFormat("en") };
