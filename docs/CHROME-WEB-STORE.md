# Publishing LearnCo to the Chrome Web Store

## Important Note About Websites vs. Chrome Extensions

The **Chrome Web Store no longer accepts standalone websites or hosted web apps** (Chrome Hosted Apps were deprecated). To list LearnCo in the Chrome Web Store, Google requires a **Manifest V3 Chrome Extension** `.zip` package submitted through your own **Chrome Web Store Developer account** ($5 one-time registration fee).

This repository now includes both options:

1. **Direct Chrome Install (PWA — live now, no store needed):** LearnCo already includes a Web App Manifest (`public/manifest.json`), service worker (`vite-plugin-pwa`), and 192px/512px icons. Users can install LearnCo directly from Chrome's address bar (**Install LearnCo**) on desktop and mobile.
2. **Chrome Web Store Companion Extension (`chrome-extension/`):** A genuine Manifest V3 companion extension designed to pass Chrome Web Store review with standalone study utility (not just a bookmark):
   - Persistent **Pomodoro Focus Timer** (runs in the background via `chrome.alarms` with desktop notifications and daily focus totals)
   - **Chrome Side Panel** for keeping study notes and captured web highlights beside any webpage or lecture
   - **Right-click highlight capture** (`Save selection to LearnCo notes` / `Capture & open LearnCo AMI Assistant`)
   - **Quick Workspace Launchers** for all 9 LearnCo modules (Dashboard, Practice Arena, AI Tools, AMI Assistant, Achievers Hub, Study Planner, Creator Studio, Mistakes, Help Guide)
   - **Settings page** to configure your permanent LearnCo production URL and launch mode (new tab vs. standalone app window)

---

## 1. Test Locally in Chrome

1. Open `chrome://extensions` in Google Chrome.
2. Enable **Developer mode** (top-right toggle).
3. Click **Load unpacked** and select the `chrome-extension/` folder.
4. Click the LearnCo icon in the toolbar (or press `Alt+Shift+L`) to test the popup, Side Panel, focus timer, right-click capture, and launchers.

---

## 2. Update Your Production URL & Build the Upload `.zip`

Before submitting to the Chrome Web Store:

1. Publish LearnCo to a permanent HTTPS domain (or use your deployed shared URL).
2. Update `DEFAULT_BASE_URL` in `chrome-extension/shared.js` and `homepage_url` in `chrome-extension/manifest.json` to match your permanent production URL.
3. Run:

   ```bash
   npm run build:extension
   ```

4. This validates `manifest.json`, icons (`16`, `32`, `48`, `128`), and referenced files, then outputs:

   ```
   dist-extension/learnco-chrome-extension-v1.0.0.zip
   ```

---

## 3. Submit in the Chrome Web Store Developer Console

1. Open the [Chrome Web Store Developer Dashboard](https://chrome.google.com/webstore/devconsole) and register your developer account ($5 one-time fee).
2. Click **+ New Item** and upload `dist-extension/learnco-chrome-extension-v1.0.0.zip`.
3. Fill out the **Store Listing** tab:
   - **Title:** `LearnCo — AI Study Companion`
   - **Summary:** `Companion for LearnCo: built-in focus timer, study notes, highlight capture, and quick workspace launchers.`
   - **Category:** `Education`
   - **Language:** `English`
   - **Graphic Assets required by Google:**
     - Store Icon: `128 × 128` PNG (use `chrome-extension/icons/icon-128.png`)
     - At least 1 Screenshot: `1280 × 800` (or `640 × 400`) PNG/JPEG showing the extension popup/side panel beside LearnCo
     - Small Promo Tile: `440 × 280` PNG/JPEG (recommended for featured placement)
4. Fill out the **Privacy** tab (exact justifications):
   - **Single Purpose:**
     > Helps students focus and capture study notes while browsing, with one-click launchers into the LearnCo AI learning workspace.
   - **Permission Justifications:**
     - `storage`: Saves user preferences, Pomodoro timer state, daily focus minutes, and captured notes locally in `chrome.storage.local`.
     - `sidePanel`: Opens the LearnCo Study Panel alongside webpages for side-by-side note taking and focus tracking.
     - `contextMenus`: Adds right-click actions to save selected webpage text into the local notes inbox or open the Study Side Panel.
     - `alarms`: Keeps the focus timer accurate when the extension popup is closed.
     - `notifications`: Alerts the student when a focus session or break finishes.
     - `clipboardWrite`: Copies saved notes or highlights to the clipboard when the user clicks Copy or Copy All.
   - **Remote Code:** Select **No, I am not using remote code**.
   - **Privacy Policy URL:** `https://<your-deployed-learnco-domain>/extension-privacy.html` (included in `public/extension-privacy.html`).
   - **Data Usage:** Declare that the extension does **not** collect or sell personal data; all notes, highlights, and timer settings remain local in Chrome.
5. Click **Submit for Review**.
