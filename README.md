# Click — Kredit (qarz berish) server qismi

NestJS 12 + TypeORM (SQLite) + JWT. Mijoz kredit uchun ariza beradi, admin tasdiqlaydi yoki rad etadi, mijoz to'lov qiladi yoki kreditni muddatidan oldin yopadi. Har kuni kechikkan to'lovlar uchun penya hisoblanadi.

## Ishga tushirish

```bash
npm install
cp .env.example .env     # JWT_SECRET va ADMIN_PASSWORD ni to'ldiring
npm run start:dev        # http://localhost:3000/api
```

`ADMIN_PASSWORD` berilsa, birinchi ishga tushganda `ADMIN_PHONE` raqamli admin yaratiladi. Bo'sh bazaga 3 ta kredit mahsuloti avtomatik qo'shiladi.

Testlar: `npm test` (moliyaviy hisob-kitoblar), `npm run test:e2e`.

## Asosiy qoidalar

- **Pul** bazada tiyinda (butun son) saqlanadi, API esa so'mda ishlaydi (ko'pi bilan 2 ta kasr xona).
- **Grafik**: annuitet (teng oylik to'lov). Oxirgi to'lov yaxlitlash farqini o'ziga oladi.
- **Skoring** (ariza berilganda avtomatik): muddati o'tgan qarzi bo'lsa yoki barcha oylik to'lovlar daromadning `MAX_DTI_PERCENT` foizidan oshsa, ariza `REJECTED` bo'ladi (sababi bilan). Aks holda `PENDING` holatida admin ko'rib chiqadi.
- **To'lov taqsimoti**: eng eski to'lovdan boshlab, avval penya, keyin foiz, keyin asosiy qarz.
- **Penya**: kechikkan kun × `penaltyRatePerDay`% × to'lanmagan summa. Har bir to'lovning 50% idan oshmaydi. Har kuni 00:05 da (Asia/Tashkent) hisoblanadi.
- **Muddatidan oldin yopish**: joriy davrgacha bo'lgan qarz to'liq olinadi, keyingi oylarning foizi kechiriladi.
- **Idempotency-Key** sarlavhasi: shu kalit bilan qayta yuborilgan to'lov ikki marta yechilmaydi.
- Bir vaqtda bir nechta so'rov kelsa: jarayon ichida mutex, bazada `version` ustuni (optimistic lock).

Kredit holatlari: `PENDING → ACTIVE → CLOSED`, `PENDING → REJECTED | CANCELLED`.

## API (`/api` prefiksi)

| Metod | Yo'l | Kim | Vazifasi |
| --- | --- | --- | --- |
| POST | `/auth/register` | hamma | `{phone, fullName, password, monthlyIncome}` → token |
| POST | `/auth/login` | hamma | `{phone, password}` → `accessToken` |
| GET / PATCH | `/users/me` | mijoz | profil, daromadni yangilash |
| GET | `/loan-products` | hamma | kredit mahsulotlari |
| GET | `/loan-products/calculator?productId=&amount=&termMonths=` | hamma | kredit kalkulyatori va to'lov grafigi |
| POST / PATCH | `/loan-products`, `/loan-products/:id` | admin | mahsulot yaratish/o'zgartirish |
| POST | `/loans` | mijoz | ariza `{productId, amount, termMonths}` |
| GET | `/loans`, `/loans/:id` | mijoz | o'z kreditlari, grafik, to'lovlar, qoldiq |
| POST | `/loans/:id/cancel` | mijoz | ko'rib chiqilayotgan arizani bekor qilish |
| POST | `/loans/:id/payments` | mijoz | to'lov `{amount}` (+ `Idempotency-Key`) |
| GET / POST | `/loans/:id/payoff` | mijoz | muddatidan oldin yopish summasi / yopish |
| GET | `/admin/loans?status=&userId=&page=&limit=` | admin | barcha kreditlar |
| GET | `/admin/loans/stats` | admin | portfel statistikasi |
| GET | `/admin/loans/:id` | admin | kredit tafsiloti |
| POST | `/admin/loans/:id/approve` | admin | tasdiqlash + pul berish (grafik bugundan boshlanadi) |
| POST | `/admin/loans/:id/reject` | admin | rad etish `{reason}` |
| POST | `/admin/loans/overdue/run` | admin | penya hisobini hozir ishga tushirish |

Himoyalangan yo'llarga `Authorization: Bearer <accessToken>` sarlavhasi kerak.

## Productionga chiqishdan oldin

- `synchronize: true` o'rniga migratsiyalarga o'ting (`src/app.module.ts`), kerak bo'lsa PostgreSQL ishlating.
- `JWT_SECRET` ni kamida 32 baytli tasodifiy qiymat qiling.
- Kartaga pul o'tkazish yoki kartadan pul yechish (Click/Payme/Uzcard) hozircha **yo'q**: `approve` va `payments` faqat yozuvlarni saqlaydi. Haqiqiy to'lov provayderi ulanishi kerak.
