# راهنمای نصب و استقرار IZAD Animora AI

این نسخه از Cloudflare Workers، Workers AI، D1 و R2 استفاده می‌کند. دامنه فعلی شما عمداً تغییر داده نمی‌شود؛ استقرار اولیه روی آدرس آزمایشی Workers انجام می‌شود.

## پیش‌نیازها
- حساب Cloudflare با دسترسی Workers، Workers AI، D1 و R2
- Node.js نسخه 20 یا جدیدتر
- دسترسی ترمینال به مخزن GitHub

## ۱. دریافت پروژه و نصب Wrangler

```bash
git clone https://github.com/abolfazlhr021-source/izad-animora-ai.git
cd izad-animora-ai
npm install
npm install --save-dev wrangler
npx wrangler login
```

## ۲. ساخت پایگاه داده D1

```bash
npx wrangler d1 create izad-animora
```

شناسه‌ای را که Cloudflare برمی‌گرداند در فایل `wrangler.toml` به‌جای `REPLACE_WITH_D1_DATABASE_ID` قرار دهید. این شناسه محرمانه نیست؛ اما توکن Cloudflare محرمانه است.

سپس migration را اجرا کنید:

```bash
npx wrangler d1 migrations apply izad-animora --remote
```

## ۳. ساخت فضای ذخیره‌سازی R2

```bash
npx wrangler r2 bucket create izad-animora-images
```

نام باکت باید دقیقاً با `bucket_name` در `wrangler.toml` یکسان باشد.

## ۴. اجرای تست‌ها

```bash
npm test
```

## ۵. اجرای محلی

```bash
npx wrangler dev
```

برای اجرای واقعی تولید تصویر، حساب باید به Workers AI دسترسی داشته باشد. تست ثبت‌نام و ورود را در محیط HTTPS یا محیط محلی مورد پشتیبانی Wrangler انجام دهید؛ کوکی نشست با ویژگی Secure تنظیم شده است.

## ۶. استقرار آزمایشی

```bash
npx wrangler deploy
```

پس از استقرار، Cloudflare یک آدرس `workers.dev` می‌دهد. ابتدا این مسیر را بررسی کنید:

```
https://YOUR-WORKER.workers.dev/api/health
```

سپس ثبت‌نام، ورود، تولید تصویر، تاریخچه، نمایش و حذف تصویر را آزمایش کنید.

## سرویس جایگزین AI Horde
اگر Workers AI خطا بدهد، درخواست به صف AI Horde منتقل می‌شود. این سرویس با کلید ناشناس کار می‌کند و ممکن است به‌دلیل صف عمومی دیر پاسخ دهد؛ زمان تحویل تضمین‌شده نیست. در صورت داشتن کلید AI Horde می‌توانی آن را به‌صورت Secret تنظیم کنی:

```bash
npx wrangler secret put HORDE_API_KEY
```

این کلید اختیاری است؛ مقدار آن هرگز در مرورگر قرار نمی‌گیرد.

## متغیرها و اسرار
در نسخه فعلی اتصال Workers AI از binding رسمی `AI` استفاده می‌کند و برای آن نیازی به قرار دادن API Token در کد نیست. هرگز توکن حساب Cloudflare یا کلیدهای ارائه‌دهندگان دیگر را در GitHub، فایل‌های عمومی یا پیام‌های چت قرار ندهید.

## وضعیت تولید و محدودیت‌ها
این نسخه هنوز پیش‌نیاز انتشار تجاری نیست. مسیر جایگزین AI Horde، کلیدهای BYOK برای Stability/Runware، کنترل سوءاستفاده و نرخ درخواست، تأیید ایمیل، بازیابی رمز، پرداخت، ویدئو و ممیزی امنیتی مستقل هنوز تکمیل نشده‌اند. تا تکمیل و آزمایش این موارد، از داده حساس یا حساب کاربران واقعی استفاده نکنید.

دامنه izaddigital.is-a.si در این دستورالعمل تغییر نمی‌کند. اتصال دامنه سفارشی باید جداگانه و پس از بررسی تنظیمات DNS و مالکیت انجام شود.
