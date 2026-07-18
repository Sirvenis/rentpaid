# RentPaid

A tiny local-first Progressive Web App for tracking rent paid-until dates.

## MVP

- Set rent amount and period: weekly, fortnightly, or monthly/30-day.
- Save the rent due date and the date rent is currently paid until.
- Show rent-cycle wording, e.g. “Rent is due every Friday”.
- Show next rent due date and ahead/today/behind status with approximate catch-up amount.
- Add a payment amount and payment date.
- Calculate how many rent days the payment covers.
- Extend the paid-until date.
- Show a phone-friendly calendar: green days are paid, red days are not paid yet.
- Save payment history in localStorage only.
- Installable PWA shell with manifest and service worker.
- Visible Update / refresh app button for future cached-phone updates.
- Soft Elias Silver Library card linking to at least four free novels, with one new free novel added every month.

## Local verification

```bash
/home/andrew/.hermes/node/bin/node calculator.test.js
/home/andrew/.hermes/node/bin/node --check calculator.js
/home/andrew/.hermes/node/bin/node --check app.js
bash scripts/check-local.sh
python3 -m http.server 8099
```

Open `http://127.0.0.1:8099/index.html`.

## Privacy

RentPaid stores data only in the current browser/device localStorage. There is no account, cloud sync, server storage, or legal/financial advice.
