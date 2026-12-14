# انتشار کافه‌گردی در بازار

شناسه نسخه فارسی `com.jollypanda.cafe_hopping` است. برای انتشار، خروجی امضاشده Persian Release را انتخاب کنید. هر محصول یک‌بار خرید، مصرفی و فعال است. ارقام زیر پیشنهاد قیمت نهایی به ریال، شامل مالیات، هستند. قیمت نمایشی از بازار خوانده می‌شود.

| شناسه | عنوان فارسی | English title | ریال | توضیح فارسی | English description |
|---|---|---|---:|---|---|
| coins_500 | بسته ۵۰۰ سکه | 500 Coins | ۱۹۰۰۰۰ | ۵۰۰ سکه برای خرید لیوان، تزئینات و میز در کافه‌گردی دریافت کنید. | Get 500 coins to spend on glasses, decorations and tables in Café Hopping. |
| coins_1200 | بسته ۱۲۰۰ سکه | 1,200 Coins | ۳۹۰۰۰۰ | ۱۲۰۰ سکه برای خرید لیوان، تزئینات و میز در کافه‌گردی دریافت کنید. | Get 1,200 coins to spend on glasses, decorations and tables in Café Hopping. |
| coins_3000 | بسته ۳۰۰۰ سکه | 3,000 Coins | ۸۹۰۰۰۰ | ۳۰۰۰ سکه برای خرید لیوان، تزئینات و میز در کافه‌گردی دریافت کنید. | Get 3,000 coins to spend on glasses, decorations and tables in Café Hopping. |
| coins_7000 | بسته ۷۰۰۰ سکه | 7,000 Coins | ۱۷۹۰۰۰۰ | ۷۰۰۰ سکه برای خرید لیوان، تزئینات و میز در کافه‌گردی دریافت کنید. | Get 7,000 coins to spend on glasses, decorations and tables in Café Hopping. |

## نام فارسی

کافه‌گردی

## توضیح کوتاه فارسی

رنگ‌های نوشیدنی را جدا کن و در کافه‌های ایران از شهری به شهر دیگر برو.

## توضیح فارسی

در هر لیوان چند رنگ روی هم نشسته‌اند. کدام را اول می‌ریزی؟ در کافه‌گردی باید با جابه‌جایی لایه‌های نوشیدنی، هر لیوان را با یک رنگ پر کنی. چند حرکت جلوتر را ببین و یک لیوان خالی برای موقعیت‌های سخت نگه دار.

در کافه‌های تهران، مشهد، رشت و اصفهان بازی کن. با حل معماها سکه بگیر و برای نوشیدنی‌هایت لیوان، تزئینات و میز دلخواهت را انتخاب کن. چالش روزانه را هم امتحان کن.

خرید بسته‌های سکه اختیاری است. موجودی و پیشرفت بازی روی همین دستگاه ذخیره می‌شوند.

## English name

Café Hopping

## Short description

Sort colorful drinks and solve puzzles as you visit cafés across Iran.

## Description

Each glass holds a stack of colors. Which layer will you pour first? Move the drinks between glasses until each full glass holds just one color. Think a few moves ahead and keep an empty glass handy for tricky puzzles.

Visit cafés in Tehran, Mashhad, Rasht and Isfahan. Earn coins by solving puzzles, choose your favorite glasses, decorations and tables, and take on the daily challenge.

Coin packs are optional in-app purchases. Progress and coin balances are stored on this device.

## آزمون انتشار

- روی نسخه امضاشده فارسی، با حساب آزمایشی بازار قیمت هر چهار شناسه را مقایسه کنید.
- لغو خرید نباید موجودی را تغییر دهد. یک بسته را دو بار بخرید و مبلغ سکه هر خرید را بررسی کنید.
- پس از پرداخت و پیش از تحویل، برنامه را ببندید و فروشگاه را دوباره باز کنید. هر رسید باید فقط یک بار در همان نصب اعتبار بگیرد.
- اعتبارسنجی فعلی با کلید عمومی در دستگاه انجام می‌شود. برای بازیابی پس از حذف داده، تطبیق بازپرداخت و جلوگیری از استفاده مجدد روی چند دستگاه، دفتر تراکنش و تایید سمت سرور لازم است. اطلاعات محرمانه API را در APK یا مخزن ذخیره نکنید.

## ارسال از GitHub Actions

گردش‌کار Android روی main بعد از بررسی امضا، نسخه و زبان و ساخت GitHub Release، فقط APK فارسی را به [API پیشخان](https://developers.cafebazaar.ir/fa/guidelines/feature/pishkhan-api) می‌فرستد. توکن مخصوص همین برنامه باید در Secret با نام `BAZAAR_PISHKHAN_TOKEN` باشد. مقدار توکن در بازی استفاده نمی‌شود.

- پیش‌فرض، ارسال برای بررسی و انتشار دستی پس از تأیید است. متغیر مخزن `BAZAAR_AUTO_PUBLISH=true` انتشار پس از تأیید را خودکار می‌کند.
- برای توقف ارسال بدون توقف بیلد، `BAZAAR_DISABLED=true` را تنظیم کنید.
- متن تغییرات اختیاری از متغیرهای `BAZAAR_CHANGELOG_FA` و `BAZAAR_CHANGELOG_EN` خوانده می‌شود.
- پیش‌نویس متفاوت یا خالی خودکار حذف نمی‌شود. ابتدا در پیشخان بررسی کنید. اگر فایل دقیقاً همان نسخه و هش را دارد، اجرای دوباره درخواست بررسی را ادامه می‌دهد.
- آزمون آفلاین با `node --test scripts/bazaar-release.test.mjs` اجرا می‌شود.
- ورود با بازار وضعیت حساب را نمایش می‌دهد. ذخیره بازی و موجودی همچنان محلی است. ورود با بازار را در پیشخان همان برنامه فعال کنید.
