# VyapariMitra 1.0 (local demo mode)
Run: `npm install` then `npm run dev`, open http://localhost:3000
Owner login: owner@vyaparimitra.in / Owner@123. The owner adds, switches off and removes employee accounts in the Employees page
(two starter employees: staff1@vyaparimitra.in / Staff1@123, staff2@vyaparimitra.in / Staff2@123).
Data and logins live in this browser only. Download a backup from Settings regularly.
Firebase files are kept for later and are not used in this mode.

## Firebase mode (Round 1)
With the Firebase values in .env.local the app uses real logins: owners create a shop, owners add employees, customers sign up themselves.
Deploy the rules: `npx firebase-tools deploy --only firestore:rules`. Then, as owner, open Settings > Online ordering > Publish my products.
Billing, stock, customers, expenses and reports are still kept in the browser of the shop device (Round 2 moves them to Firestore).

## Round 2: shared shop data
Products, bills, stock movements, customers, khata, expenses, purchases and settings now live in Firestore (shops/{id}/...) and sync live between devices.
The first owner device uploads its local data if the cloud is empty. Re-deploy rules: `npx firebase-tools deploy --only firestore:rules`.
