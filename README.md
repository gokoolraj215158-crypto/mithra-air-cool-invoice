# Mithra Air Cool - Invoice Generator Web App

A clean, modern invoice generation web application built specifically for **Mithra Air Cool**.

## Features

- **Pixel-Perfect A4 Replica**: Recreates the visual identity, colors, typography, header gradient, wave accent, and bank details of the official Mithra Air Cool invoice.
- **Dynamic Auto-Adjusting Table**: Add, edit, or remove line items with automatic row adjustment and real-time total recalculation.
- **GST Options**:
  - **Without GST (0%)**: CGST and SGST show ₹0 (as in the sample invoice).
  - **With GST (18%)**: Calculates 9% CGST + 9% SGST automatically.
  - **Inter-State IGST (18%)**: Calculates 18% IGST for supply outside Tamil Nadu.
- **Auto Indian Currency to Words**: Automatically converts the grand total into Indian English words (e.g., *Seven thousand Six Hundred Fifty only*).
- **One-Click Print / PDF Export**: Optimized `@media print` layout for standard A4 printing and saving as PDF.
- **Auto-Save Drafts**: Saves edits to browser storage so your friend never loses progress.

## Sharing a file into the app

On Android with a compatible browser such as Chrome, open the deployed HTTPS site and install it from the browser menu. In the file manager, select a PDF, choose Share, then choose Mithra Invoice. The app opens the file for editing. The share option may take time to appear after installation. Reinstall the web app if the installed version still uses an older manifest.

Receiving files from the system share menu is not generally available to web apps on iPhone or iPad. Use Upload PDF on those devices. Sharing requires the deployed HTTPS site and a browser that supports Web Share Target. Opening `index.html` directly from disk does not register a share target.

Print / Save PDF asks for a filename and uses it as the suggested print title. The browser's print dialog controls the final filename, so check or change it there if needed.

Deploy `manifest.webmanifest`, `service-worker.js`, `icon-192.png` and `icon-512.png` alongside the existing app files.

## Deploying to GitHub Pages

1. Create a repository on GitHub (e.g. `mithra-air-cool-invoice`).
2. Push your code:
   ```bash
   git remote add origin https://github.com/dgr0ne/mithra-air-cool-invoice.git
   git push -u origin main
   ```
3. In your GitHub repository:
   - Go to **Settings** > **Pages** (on the left menu).
   - Under **Build and deployment** > **Source**, select **Deploy from a branch**.
   - Under **Branch**, select `main` and `/ (root)`.
   - Click **Save**.
4. Within 1–2 minutes, your live web app link will be ready at:
   `https://dgr0ne.github.io/mithra-air-cool-invoice/`
