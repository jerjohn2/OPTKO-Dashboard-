# OPTKO

OPTKO is a private workspace for public-sector takeout planning. It runs entirely in your browser. Accounts, plays, and notes stay on this computer. Nothing is sent to a server.

The views for the board, footprint, attack card, timeline, competitors, defense, and manager summary are placeholders. Settings is ready: vendors, score cutoffs, sample accounts, backup, and import.

## What you need

Install [Node.js](https://nodejs.org/) (version 22 or newer is a safe choice). You do not need a database or an account.

## Install and run

In this folder:

```bash
npm install
npm run dev
```

Open [http://localhost:5173](http://localhost:5173).

The first screen is the Takeout Board placeholder. Open **Settings** to load 12 fictional sample accounts, edit the vendor list, or change the cutoffs.

## Checks

```bash
npm run typecheck
npm test
npm run build
```

`npm run build` writes a static site into `dist/`. You can open that build with:

```bash
npm run preview
```

## Your data

OPTKO saves automatically in this browser (IndexedDB). Export a backup from Settings when you want a copy you can move. The file is named `optko-backup-YYYY-MM-DD.json`. Settings reminds you after 7 days, or after the number of days you set.

Import replaces everything currently stored, and only after you review the file and confirm. Clearing data asks you to type `CLEAR`.

Vulnerability, access, and prize are yours. Changing a cutoff changes the band label the app will show later. It does not rewrite those three numbers.
