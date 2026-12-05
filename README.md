# Snowball

Mobile-first app that reads a public Google Sheet and shows savings, investments and spending, with a monthly review. Expo (React Native, Expo Router, TypeScript), deployed to the web on Vercel.

- No accounts, no database. Sheet link, calendar, switches and cached rows stay on the device.
- `api/sheet.ts` is a small Vercel function. It only talks to docs.google.com and only with a validated spreadsheet id and tab name.
- Toman only. Persian and Gregorian calendars. Rules-based review, no AI service.

## Run

    npm install
    npm test
    npm run build      # static web export to dist/

The `/api/sheet` function runs on Vercel (`vercel dev` locally).

## Sheet shape (assumed until a real sheet is shared)

Tabs `Savings` and `Spending`, header row with Date, Item, Category, Amount. Tab names can be changed on the Check data screen. Column headers are matched by name.
