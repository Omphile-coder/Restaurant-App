# Restaurant App

A React Native restaurant project in progress. The TypeScript and Express backend serves a menu from PostgreSQL. The frontend folder is reserved for the mobile app.

## Run the backend

Use Node.js 24 and a separate empty PostgreSQL database, such as a Neon development database. From the project root, run these commands in PowerShell on first setup.

~~~powershell
cd backend
npm ci
Copy-Item .env.example .env
~~~

Set DATABASE_URL in backend/.env to your PostgreSQL connection string. Keep it private. If .env already exists, skip the copy step.

~~~powershell
npm run check
npm run db:check
npm run db:setup
npm start
~~~

The setup script creates categories and menu_items and seeds three sample dishes and drinks. It skips existing names within each category. Run it only against your intended development database.

Open [the menu](http://127.0.0.1:3000/menu) on the same computer. GET /menu returns an array with each item's ID, name, category, description, price in rand and image filename. Images are placeholders. Press Ctrl+C to stop the server.
