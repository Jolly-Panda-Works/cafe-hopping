export const decor = [
  ["fruit", "میوه‌ها", "Fruit", 0],
  ["stripe", "نی راه‌راه", "Striped straw", 250],
  ["spiral", "نی فنری", "Spiral straw", 800],
  ["heart", "نی قلبی", "Heart straw", 800],
  ["coral", "چتر مرجانی", "Coral umbrella", 1000],
  ["turquoise", "چتر فیروزه‌ای", "Turquoise parasol", 750],
  ["pop", "آب‌نبات", "Lollipop", 1200],
  ["rose", "گل سرخ", "Red rose", 0, 25],
  ["marshmallow", "مارشمالو", "Marshmallow", 1000],
  ["wafer", "ویفر شکلاتی", "Chocolate wafer", 1000],
  ["star", "ستاره طلایی", "Gold star", 1500],
  ["butterfly", "پروانه", "Butterfly", 1500],
  ["fan", "بادبزن", "Fan", 750],
] as const;
export const tables = [
  ["jade", "چوب یشمی", "Jade wood", 0],
  ["oak", "بلوط روشن", "Light oak", 800],
  ["espresso", "اسپرسو", "Espresso", 1200],
  ["navy", "آبی نفتی", "Petrol blue", 1500],
  ["marble", "مرمر سفید", "White marble", 1800],
  ["onyx", "مرمر مشکی", "Black marble", 2000],
  ["tile", "کاشی فیروزه‌ای", "Persian tile", 0, 100],
  ["mahogany", "ماهاگونی", "Mahogany", 2500],
] as const;

export type Decor = typeof decor[number][0];
export type Table = typeof tables[number][0];
export type Cosmetic = typeof decor[number] | typeof tables[number];
export const shopArt = (id: string) => "/assets/cafegard/shop/" + id + ".webp";

export function collection<T extends string>(
  catalog: readonly (readonly [T, string, string, number, number?])[],
  saved: readonly T[] | undefined, stars: Record<number, number>
) {
  return catalog.filter(([id,,,price,level]) => level ? !!stars[level] :
    !price || (Array.isArray(saved) && saved.includes(id))).map(([id]) => id);
}
