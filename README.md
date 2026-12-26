# Courier Billing System

React and Tailwind web app, Expo and React Native Android/iOS client, Express API, and MongoDB. The web app handles registration approvals, courier and tariff setup, AWB stock, walk-in and credit bookings, Excel imports, printing, MIS reconciliation and credit billing. The mobile client handles registration, shared approval, sign-in, dashboard, profile and walk-in booking.

## Run locally on Windows

Use Node.js 24 LTS and standalone MongoDB. Install dependencies from the repository root.

```powershell
npm ci --prefix server
npm ci --prefix web
npm ci --prefix mobile
```

Copy `server/.env.example` to `server/.env` and enter the administrator details. Generate a fresh JWT secret with `node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"`. Set a unique administrator password.

Run MongoDB in its own terminal. Replace the executable path if your MongoDB version differs.

```powershell
New-Item -ItemType Directory -Force .local/mongo
& 'C:\Program Files\MongoDB\Server\8.3\bin\mongod.exe' --dbpath .local/mongo --bind_ip 127.0.0.1 --port 27029
```

In the server terminal, run `cd server`, then `npm run create-admin` once and `npm start`. In another terminal, run `npm run dev --prefix web` from the root. Open [the web app](http://127.0.0.1:5173/) and check [the API](http://127.0.0.1:5000/api/health). All providers can stay blank for local booking and billing. Development can store resized courier logos directly in the local database. Production uses Cloudinary.

For Android, copy `mobile/.env.example` to `mobile/.env`, then run `npm start --prefix mobile`. Use an SDK 54-compatible [Expo Go build](https://expo.dev/go?device=true&platform=android&sdkVersion=54). Android emulators reach the Windows host at `10.0.2.2`. A physical phone on the same trusted network needs the workstation’s LAN address in `EXPO_PUBLIC_API_URL`, an API listener reachable from that phone and a firewall rule limited to that network. A local iOS simulator uses loopback on its own Mac. Use an Expo development build for physical iOS testing if Expo Go does not support this SDK. The mobile bundle ID and package name are placeholders to confirm before enrolling or publishing.

## Workflows

1. Add a courier and its logo, enter walk-in tariffs, and register AWB stock. For credit shipments, add a credit client, negotiated tariffs and client AWBs.
2. On walk-in bookings, look up the sender by mobile, select up to three recent consignor-to-consignee addresses or enter a new one. Auto-select AWB stock or type a registered number. Charges are calculated again on the server when the booking is saved. Mark cash collected only when received.
3. Download the walk-in or credit bulk template. Submit up to 250 rows from the first sheet. Use a stable, unique import reference per row across files of the same booking type. Keep that reference on retries. Credit imports use a previously saved consignee address and the client’s billing contact. Enter `YES` in WhatsApp Consent only when both contacts have opted in.
4. Save each courier’s column names under **Masters → MIS Mapping**, then choose that courier’s format on the MIS upload page. One billing month per upload, with up to 5,000 shipment rows. The standard workbook uses the `CourierMIS` worksheet. Mapped imports use their configured worksheet or the first one. Input dates should use YYYY-MM-DD and weights should use grams. AWB and courier identify the booking. Destination, shipment type and chargeable weight must pass validation before invoicing. Eligible credit shipments generate client-wise drafts for that batch, with invoice periods taken from the booking month. Use a consolidated monthly file when you want one draft per client for that month.
5. Open a booking from its register to print a postcard AWB label with a Code 128 barcode, an A4 receipt, or a declaration. Print the label at actual size on 100 × 150 mm stock. Finalize credit invoice drafts from the invoice workflow after review.

## External providers

| Service | Setup | Starting cost |
| --- | --- | --- |
| Render | Static frontend from `web` with `npm ci && npm run build`, publish `dist`, and rewrite client routes to `index.html`. API from `server` with `npm ci` and `npm start`. Set `HOST=0.0.0.0`, the actual production origins in `CORS_ORIGINS`, and `VITE_API_URL=https://YOUR-API/api`. | Static hosting has no compute fee within allowances. Always-on Starter API starts at US$7/month. [Render pricing](https://render.com/pricing) |
| MongoDB Atlas | Create the database and a scoped application user. Keep database traffic restricted to the application. Store logos in Cloudinary and render slips on demand to save database space. Confirm backup requirements before carrying real customer records. | Free 512 MB for a pilot. Flex has 5 GB and costs US$8–30/month for 30 days, depending on usage. [Atlas pricing](https://www.mongodb.com/pricing) · [Flex cost](https://www.mongodb.com/docs/atlas/billing/atlas-flex-costs/) |
| Resend | Verify a sending domain, create an API key, and set `BOOKING_EMAIL_FROM` to an address on the verified domain. Booking confirmation emails include a barcode slip image. | Free for 3,000 emails/month, capped at 100/day. Two separate contacts per booking use two emails. Pro is US$20/month for 50,000 emails. [Resend pricing](https://resend.com/pricing) |
| Meta WhatsApp Cloud API | Set up the business portfolio, WhatsApp Business Account and sender number in Meta. Create an approved utility template with an image header and one body variable for the AWB. Configure its name, language, phone-number ID, supported Graph version and token. Use opted-in test numbers before going live. | Rates depend on the destination market, message category and volume. Budget up to two delivered utility messages per opted-in booking, using the current India rate card for Indian numbers. [Meta pricing](https://business.whatsapp.com/products/platform-pricing) |
| Razorpay | Start in test mode. Add API keys and subscribe to `payment_link.paid` at `/api/payments/razorpay/webhook` with its own webhook secret. UPI/card walk-in bookings can open hosted checkout. A validated webhook records payment. | Check the applicable domestic/payment-link fees for your account. Standard payment gateway pricing is generally 2% plus GST on the fee. [Razorpay pricing](https://razorpay.com/pricing/) |
| Cloudinary | Set the three server credentials for courier logo uploads. | Free tier available. [Cloudinary pricing](https://cloudinary.com/pricing) |
| Google Play and Apple App Store | Register under the business account, confirm app identifiers, prepare the privacy policy and store disclosures, and validate builds before submission. | Google Play US$25 once. Apple Developer Program US$99/year. [Google Play](https://support.google.com/googleplay/android-developer/answer/6112435) · [Apple](https://developer.apple.com/programs/enroll/) |

A small hosted pilot can start at about US$7/month for the API plus domain, gateway and WhatsApp usage. Moving Atlas to Flex takes that baseline to about US$15–37/month. Paid email adds US$20/month when required. The server records provider acceptance for notification tasks. Failed or uncertain provider calls stay available for review in the booking’s notification records. Use a separate database and test keys to exercise all provider paths before turning on live booking delivery.

## Verification and performance

- Local smoke test from `server`: `node scripts/smoke-local.js`. It requires the isolated `courier_local` development database and the test administrator configured in `server/.env`. It creates synthetic accounts, books shipments, imports both booking types, and generates a draft invoice.
- AWB and import-reference claims use MongoDB uniqueness plus atomic updates. This supports standalone MongoDB. Common AWB claims cover both booking types. Imported booking rows can be retried by reference.
- The mobile lookups project only contact fields and cap recent address results. Booking screens load on demand in the web app. Bulk booking processes rows sequentially, so AWB and tariff validation stays predictable, with O(n) workbook/result memory under the row cap. MIS matches AWBs in bounded queries and groups drafts by client. PDF/PNG and raw workbook bytes do not accumulate as MongoDB attachments in production.
- Before deployment, confirm document wording, real courier formats, live message templates, merchant settlement, print dimensions on your printer and mobile builds on actual devices. Review existing lint findings across inherited web screens and audit staff permissions against your operating roles.

