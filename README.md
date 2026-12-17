# Restaurant App

A React Native restaurant project in progress. The TypeScript and Express backend serves a menu from PostgreSQL. The Expo frontend displays the menu and individual dishes.

## Run the backend

Use Node.js 24 and a separate empty PostgreSQL database, such as a Neon development database. From the project root, run these commands in PowerShell on first setup.

~~~powershell
cd backend
npm ci
Copy-Item .env.example .env
~~~

Set DATABASE_URL in backend/.env to your PostgreSQL connection string. For a new installation, generate a private JWT_SECRET with the command below and paste the result after JWT_SECRET= in backend/.env. Keep an existing key unchanged.

~~~powershell
node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"
~~~
 Keep it private. If .env already exists, skip the copy step.

~~~powershell
npm run check
npm run db:check
npm run db:setup
npm start
~~~

The setup script creates categories and menu_items and seeds three sample dishes and drinks. It skips existing names within each category. Run it only against your intended development database.

Open [the menu](http://127.0.0.1:3000/menu) on the same computer. GET /menu returns an array with each item's ID, name, category, description, price in rand and image filename. Photo filenames resolve under /images/food/. Press Ctrl+C to stop the server.

## Authentication

Run npm test from backend after database setup. The tests use temporary tables in a transaction. The API listens on loopback for local development.

- POST /auth/register accepts name, surname, email, password, address, contactNumber (7 to 15 digits, optional leading +) and testCard (demo-visa or demo-mastercard). Use fictional data only. Passwords require 15 or more characters and at most 72 UTF-8 bytes.
- POST /auth/login accepts email and password. It returns a bearer token valid for 15 minutes. The two POST routes share a limit of 20 attempts per IP every 15 minutes in this process.
- GET /auth/me requires the Authorization header with Bearer followed by a space and the token.
- PATCH /auth/me uses the same bearer token. Send one or more of name, surname, email, contactNumber, address and testCard. Omitted fields stay unchanged. Use the updated email at the next login.
- GET /menu and GET /menu/:id remain public. Creating, editing and deleting items require an authenticated admin. Registration always creates customers. A trusted database operator must grant admin access separately.

## Food customisation

Run npm run db:setup in backend to load the sample menu and options. GET /menu/:id/options returns the base price in cents and the available groups. Use the option IDs returned by this request. They can vary between databases.

POST /menu/:id/quote accepts a JSON object with quantity (1 to 99) and optionIds (an array of distinct integers). For an item without options, send an empty array. Both endpoints are public. Prices in this preview are in cents. Divide totalCents by 100 for rand. The preview does not save a cart or order.

## Shopping cart

Run npm run db:setup to create the cart tables on a new development database.
All amounts are integer cents. Use fictional data. Keep guest tokens and login tokens private.

1. A guest calls POST /cart/guest once and saves guestToken. Send it as X-Cart-Token on subsequent guest requests.
2. A signed-in user sends Authorization with Bearer and the login token. After a guest signs in, call POST /cart/claim with both headers once. This transfers all guest lines into the account cart and retires the guest token. Discard it after success.
3. GET /cart returns items and totalCents. POST /cart/items takes itemId, quantity and optionIds. Use IDs from GET /menu/:id/options. Each addition creates a separate line.
4. PATCH /cart/items/:lineId accepts quantity or optionIds or both. An array replaces the complete selection. DELETE /cart/items/:lineId removes one line. DELETE /cart clears all lines.
5. POST /cart/checkout requires a signed-in customer and a nonempty cart. It returns a fresh preview only. No payment or order occurs.

The API recalculates totals from the menu. A stale selection can return 409 with its lineId. Edit or remove it. Guest carts currently have no automatic expiry.

## Checkout and order history

Run npm run db:setup on a fresh development database. Each request below needs the customer's bearer token. Use fictional addresses and demo cards only. No payment is processed.

1. POST /cart/checkout previews a nonempty cart. Send an empty object for saved defaults or supply address and/or testCard (demo-visa or demo-mastercard) for this order only.
2. Display the items, totalCents, address and testCard. After customer confirmation send POST /orders with checkoutKey, address and testCard from the preview. A 409 means the customer must review a fresh preview. A successful 201 saves the receipt and removes the purchased lines.
3. GET /orders lists the signed-in customer's orders, newest first. GET /orders/:id returns a single receipt. After a network interruption check order history before retrying.

## Admin dashboard

Run the backend database setup before first use. Send an existing admin's bearer token on every request. Guests receive 401 and customers receive 403. Registration never grants admin access.

| Method | Path | Result |
| --- | --- | --- |
| GET | /admin/dashboard | Customer and order counts, revenueCents, popularItems, daily and weekly |
| GET | /admin/restaurant | Profile or null before first save |
| PUT | /admin/restaurant | Create or replace name, address, phone and openingHours (required strings of 1-250 characters) |
| GET | /admin/orders | Newest 50 orders across customers. Use ?before=42 to continue below ID 42 |
| GET | /admin/orders/:id | Saved receipt including selections and delivery address |
| PATCH | /admin/orders/:id/status | Send {"status":"preparing"} to start a placed order |

Orders move from placed to preparing to ready to delivered. Cancellation is allowed while placed or preparing. Invalid values return 400, missing orders return 404 and disallowed transitions return 409.

The order count includes cancellations. Revenue measures delivered order value in cents using demo cards. No funds are collected. The top five foods use delivered quantities. Charts group delivered orders by placement date in Africa/Johannesburg, including the current day and week. Each point contains start and totalCents. Empty periods show zero. The daily chart spans seven days and the weekly chart spans eight weeks beginning on Mondays.

## Food photos and the Loaf & Purr menu

Run the backend and start Expo with npm start from frontend after npm ci. The Android Studio emulator reaches the computer via 10.0.2.2. The API uses port 3000. Set EXPO_PUBLIC_API_URL to an accessible API origin for other devices.

Place public photos in backend/public/food and save only the filename in menu_items.image. Use letters, numbers, underscores or hyphens and a JPG, JPEG, PNG or WebP extension. Change the filename when replacing an image to avoid cached copies. Run node --env-file=.env --import tsx --test tests/images.test.cjs from backend to test this route.

The optional backend/database/loaf-samples.sql adds three items from the [Loaf & Purr reference](https://www.figma.com/design/NbD3OxMpt4OEMmQNA3q4It/?node-id=8-135) to a development database. The example prices come from the design. The app uses the actual menu returned by the API.

The bun, toastie and cappuccino photos come from the supplied Figma design. The original three dishes use Unsplash photos of a [burger](https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=960&q=85&fit=crop&fm=jpg), [lemonade](https://images.unsplash.com/photo-1621263764928-df1444c5e859?w=960&q=85&fit=crop&fm=jpg) and [cake](https://images.unsplash.com/photo-1578985545062-69928b1d9587?w=960&q=85&fit=crop&fm=jpg).
