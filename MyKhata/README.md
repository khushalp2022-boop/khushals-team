# My Khata for VS Code

## First run on Windows 11

1. Install Node.js 24 LTS from https://nodejs.org/ and restart VS Code.
2. Extract the ZIP. In VS Code choose File > Open Folder and select MyKhata, the folder containing run.mjs.
3. Select Terminal > New Terminal. Run `node -v` to confirm version 24, then `node run.mjs`. You can also double-click Start-MyKhata.bat in File Explorer.
4. Keep the terminal open. Visit http://127.0.0.1:3000 in Chrome or Edge. Use the six-digit local merchant password printed in your terminal.
5. Stop with Ctrl+C. Start again with the same command. Refresh the browser after frontend edits. Restart Node after editing server routes.

No VS Code extension, npm install, database installation or cloud account is required for this local mode. Live Server cannot run the backend. Node may show an experimental API warning. If the site address appears, continue. If Node is unrecognized, reinstall Node with PATH enabled and restart VS Code. If the port is busy, close the earlier server or run `$env:PORT=3001; node run.mjs` in PowerShell.

## Try a sale

Use sample data. Add a customer under Customers. Save their WhatsApp number and wait for Synced. Select Set password and enter at least 8 characters twice. Record a sale of two units at ₹95 each and a payment of ₹100. The balance should be ₹90. Open http://127.0.0.1:3000/#customer in a private window and sign in using that number and password. The customer view needs the running server. WhatsApp requires internet and manual confirmation.

For the offline demo, first log in online on the same device. After the service worker has loaded, disconnect and save an entry. Reconnect to sync. Replay last record in the sync panel to check that the transaction stays unique.

## Source guide

- app/route.ts contains the login HTML. public/style.css controls appearance.
- public/login.js handles merchant login. public/ledger.js handles stock, credit, payments, contacts and reminders. public/customer.js handles customer sign-in and the private statement.
- public/sw.js caches app assets. IndexedDB stores the local browser ledger.
- app/api/sync/route.ts and app/api/customer/route.ts are the TypeScript backend handlers. drizzle contains SQL migrations.
- run.mjs starts a loopback-only server, loads those same handlers, and adapts their Cloudflare D1 calls to Node SQLite. The original Vinext, Vite and Worker project files are included for reference. The local command bypasses the hosted build.

## Local data and passwords

The local copy starts with its own demo data. No live customer records, site secrets or production passwords are included. Keep using the same browser profile and address. Clearing browser storage can disconnect the ledger from its local database. Each browser has its own merchant ledger.

The first run creates .local/settings.json and .local/shop.sqlite. To change the local merchant password, stop the server and edit STORE_PIN in settings.json. Keep exactly six digits in quotes. Leave CUSTOMER_SECRET intact. Never publish .local or share terminal screenshots containing your password. This is a development demo. Use fictional customer data and keep the server on your own computer.
