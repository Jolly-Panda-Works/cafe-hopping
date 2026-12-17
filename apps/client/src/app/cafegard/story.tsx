import { useState } from "react";
import "./story.css";

const lines = [
  ["من ترنجم! ببین چی توی دستمه… کلید مغازه‌ای که هر روز از پشت شیشه‌ش داخلش رو نگاه می‌کردم!", "I’m Toranj! See this key? I finally got the shop I used to peek into every day!", "بریم تو", "Come inside"],
  ["خب… جیبم هم به اندازهٔ مغازه خالیه! کمکم می‌کنی اینجا رو با هم کافه کنیم؟", "Well… my purse is as empty as this place! Help me turn it into a café?", "پایه‌ام!", "Count me in!"],
  ["این دفترچهٔ مامان‌بزرگمه. از هر شهری یه دستور شربت توش نوشته. با همین چندتا لیوان شروع کنیم؟", "Grandma collected drink recipes from every city in this book. Let’s start with these glasses.", "صدای زنگ اومد!", "The doorbell!"],
  ["اولین مشتری‌مونه! شربت‌ها قاطی شدن. کمکم کن هر رنگ رو توی یه لیوان جدا بریزیم.", "Our first customer! The drinks got mixed up. Help me sort each color into its own glass.", "سفارش رو آماده کنیم", "Make the drinks"],
  ["اولین درآمدمون! با هر سفارش سکه می‌گیریم. راستی، اگه مشتری بخواد بشینه، لیوانش رو کجا بذاره؟", "Our first earnings! Every order brings in coins. But where will our customer put his drink?", "میز رو همین جلو بذاریم", "Set up our table"],
  ["همین‌جا عالیه! برای خرید وسایل بعدی، توی کافه روی غلتک بزن و بعد علامت مثبت رو انتخاب کن.", "Perfect! To buy more furniture, tap the paint roller in the café, then a plus sign.", "دیدن جایزه", "See reward"],
  ["لای دفترچه یه گل زعفرون پیدا کردم. دستور این صفحه نصفه‌ست! مشتری‌مون می‌گه توی مشهد کسی رو می‌شناسه که بقیه‌ش رو بلده.", "A saffron flower! This recipe is unfinished. Our customer knows someone in Mashhad who can help.", "چمدون رو ببندیم", "Let’s pack"],
  ["یادته اینجا فقط چندتا لیوان داشتیم؟ حالا از هر شهر یه خاطره داریم. مرسی که موندی… این یکی مهمون من!", "Remember when we only had a few glasses? Now we have a memory from every city. This one’s on me!", "برگردیم به کافه", "Back to the café"],
] as const;

export function Story({from,to,fa,finish}:{from:number;to:number;fa:boolean;finish:(skip:boolean)=>void}) {
  const [page,setPage]=useState(from);
  const line=lines[page]!;
  return <section className="toranj-story" role="dialog" aria-modal="true" aria-label={fa?"داستان ترنج":"Toranj’s story"}>
    <img key={page} src={"/assets/cafegard/story/"+page+".webp"} alt=""/>
    {page<to && <img hidden src={"/assets/cafegard/story/"+(page+1)+".webp"} alt=""/>}
    <button className="story-skip" onClick={()=>finish(true)}>{fa?"رد کردن":"Skip"}</button>
    <div>
      <strong>{fa?"ترنج":"Toranj"}</strong>
      <p aria-live="polite">{line[fa?0:1]}</p>
      <button onClick={()=>page<to?setPage(page+1):finish(false)}>{line[fa?2:3]}</button>
    </div>
  </section>;
}


const lessons = {
  invite:["هورا، اولین درآمدمون! کمکم می‌کنی کافه رو بچینیم؟ روی غلتک بزن.", "It’s a little empty here. Help me furnish the café? Tap the roller!", "بریم کافه رو بچینیم","Decorate the café"],
  edit:["روی یکی از علامت‌های + بزن و هر مدلی که دوست داری انتخاب کن. اولین خریدت مهمون من!", "Tap a plus and pick a design you like. Your first upgrade is on me!","بریم انتخاب کنیم","Let’s choose"],
  praise:["وای، چه خوش‌سلیقه‌ای! ببین چقدر به کافه‌مون میاد. با سکه‌های سفارش‌های بعدی می‌تونیم بقیهٔ وسایل رو هم بخریم.", "What a great choice! It suits our café. We can spend our next earnings on more pieces.","ادامه","Continue"],
  espresso:["مشتری‌هامون قهوه می‌خوان! بیا قهوه‌ساز برنجی رو بگیریم. روی خرید بزن.", "Our customers want coffee! Let’s get the brass espresso machine. Tap Buy.","دیدن قهوه‌ساز","See the machine"],
  short:["ای وای، هنوز # سکه کم داریم! بیا از فروشگاه هدیه‌مون رو بگیریم.", "We’re # coins short! Let’s collect our gift at the shop.","بریم فروشگاه","Visit shop"],
  gift:["اینم هدیهٔ افتتاح کافه! این سکه‌ها رو رایگان بگیر تا پول قهوه‌ساز جور بشه.", "Here’s our opening gift! These free coins cover the rest of the machine’s price.","دریافت رایگان # سکه","Get # free coins"],
  paid:["حالا سکه‌هامون کافیه! برگردیم و روی خرید قهوه‌ساز بزنیم.", "We have enough! Let’s go back and tap Buy.","برگشت به قهوه‌ساز","Back to the machine"],
  shop:["آفرین! قهوه‌سازمون آماده‌ست. توی فروشگاه می‌تونی لیوان‌های تازه و وسایل تزئینی هم بخری.", "Great work! Our machine is ready. You can also buy glasses and decorations in the shop.","دیدن فروشگاه","Explore shop"],
  giftDay:["هر روز یه هدیه برات کنار می‌ذارم. روی جعبهٔ کادو بزن تا هدیهٔ امروزت رو بگیری.", "Tap the gift box to collect a new gift each day.","چه خوب!","Great!"],
  daily:["یه سفارش ویژه هم داریم! روی ساعت بزن و چالش امروز رو حل کن تا جایزه بگیری.", "Tap the clock and solve today’s special order for a reward.","فهمیدم","Got it"],
  streak:["از حالا با هر برد یه فنجون پر می‌شه. پنج برد پشت سر هم، ۵۰ سکه انعام داره! روی فنجون‌ها بزن تا تعداد بردهات رو ببینی.", "Each win fills a cup. Five wins in a row earn 50 coins! Tap the cups to check your streak.","بزن بریم","Let’s go"],
  replay:["دلت می‌خواد یه سفارش قدیمی رو دوباره درست کنیم؟ روی بلیت‌های پایین کافه بزن و مرحله‌ت رو انتخاب کن.", "Tap the tickets at the bottom of the café to replay an earlier order.","فهمیدم","Got it"],
} as const;

type Lesson = keyof typeof lessons;
export function CafeLesson({step,fa,amount,next}:{
  step:Lesson;fa:boolean;amount:string;next:(step:Lesson)=>void;
}) {
  const line=lessons[step];
  return <aside className="cafe-lesson" data-invite={step==="invite"} data-step={step}>
    <div>
      <img src={step==="edit" ? "/assets/cafegard/story/present.webp" : step==="invite" || step==="praise" ? "/assets/cafegard/story/please.webp" : "/assets/cafegard/story/guide.webp"} alt=""/>
      <strong>{fa?"ترنج":"Toranj"}</strong>
      <p aria-live="polite">{line[fa?0:1].replace("#",amount)}</p>
      {step!=="invite" && step!=="edit" && <button onClick={()=>next(step)}>

        {step==="gift" && <img src="/assets/cafegard/header/coin.webp" alt=""/>}
        {line[fa?2:3].replace("#",amount)}
      </button>}
    </div>
  </aside>;
}
