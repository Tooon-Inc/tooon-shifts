# tooon-shifts

[日本語](./README.md)

An open-source app for contract staff: **shifts → confirm hours worked → close the month as hours × rate → the staff member reviews and submits → payment**.
The shift table and the money records live in [Tooon](https://tooon.app); this app is only the screens.

- The shift table is a Tooon database, visible and editable in the Tooon app
- Confirm the hours each shift actually took
- Close the month: worked hours grouped by site become an invoice request (Tooon computes tax and rounding)
- A screen where the staff member checks hours and amount and submits (Tooon sends no email)
- Reasons for re-closing are kept in Tooon's change log

## Run

```sh
git clone https://github.com/Tooon-Inc/tooon-shifts.git
cd tooon-shifts
npm install
npm run demo            # sample data, no Tooon account needed
cp .env.example .env    # set TOOON_API_KEY
npm run dev             # press "Tooon にシフト表をつくる" once
```

Scopes: `partners:read` `partners:write` `invoice_requests:read` `invoice_requests:write` `work:read` `work:write`. Use a key from a test workspace while trying it out.

## Before you deploy

- **There is no login.** Put the app behind your own auth. `APP_BASIC_AUTH=user:password` adds Basic auth as a stopgap.
- Keep the key on the server; never put it in a `NEXT_PUBLIC_` variable.
- No time clock and no employee payroll: this is for contract staff.

UI parts come from [@tooon-inc/ui](https://github.com/Tooon-Inc/tooon-ui). Tooon API calls go through the SDK [@tooon-inc/connect-sdk](https://www.npmjs.com/package/@tooon-inc/connect-sdk) (`src/lib/api.ts`). Every write carries a reason, which Tooon keeps in its change history.

## License

[MIT](./LICENSE) © Tooon Inc.
