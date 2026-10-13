# RefreshGeek: Auto Refresh Page

Refresh any tab on a timer, with a countdown on the toolbar icon. Watch the whole page, or one part of it, and get a desktop alert when it changes or when the words you are waiting for appear.

**Download and full guide:** https://techygeekshome.info/browser-extensions/refreshgeek/

## What it does

- **Refresh on a timer**: 10 seconds, 30 seconds, 1, 5 or 15 minutes, or any number of seconds you type.
- **Countdown on the icon**, so you can see when the next refresh is due.
- **Random gap**: vary each wait by a few seconds, so the refreshes do not land like clockwork.
- **Stop by itself**: after a number of refreshes, at a set time, when a change is spotted, or as soon as you click, type or scroll on the page.
- **Hard refresh** to skip the browser's cache, and **keep my place** to go back to where you had scrolled to.
- **Watch for changes**: the whole page or one part you pick by clicking it. Get an alert when anything changes, when some text appears (such as "In stock") or when some text disappears (such as "Sold out").
- **Desktop notification** with the new text, and the tab title flashes until you look at it. Click the notification to jump to the tab.
- **Remember for this site**: open the site again later and RefreshGeek starts with the same settings. The **Saved sites** page lists them.

## What it won't do

- It does not refresh pages in the background on a server. The tab has to be open in your browser.
- It cannot read browser pages (like settings or the extension store), so watching, keeping your place and stopping when you use the page are off there. Plain timed refreshes still work.
- Very short timers (under 30 seconds) rely on the browser keeping RefreshGeek awake. Chromium browsers can delay a refresh by a few seconds when the computer is busy or asleep.

## Install

Pick the download for your browser from the [latest release](https://github.com/techygeekshome/RefreshGeek/releases/latest).

| Browser | Download |
|---|---|
| Chrome, Brave, Opera, Vivaldi | `RefreshGeek-chrome.zip` |
| Microsoft Edge | `RefreshGeek-edge.zip` |
| Firefox (142 or newer) | `RefreshGeek-firefox.zip` |

`RefreshGeek.zip` is the same package as the Chrome and Edge downloads.

### Chrome, Edge, Brave, Opera and Vivaldi

1. Unzip the download somewhere you'll keep it.
2. Open `chrome://extensions` (or `edge://extensions`).
3. Turn on **Developer mode**.
4. Click **Load unpacked** and pick the `refreshgeek` folder.

### Firefox

1. Open `about:debugging#/runtime/this-firefox`.
2. Click **Load Temporary Add-on** and pick `RefreshGeek-firefox.zip`.

Firefox removes temporary add-ons when it closes.

### Build it yourself

The code in this repo is the Chromium version. `manifest.firefox.json` is the Firefox manifest. Run `./build.sh` to make every package in `dist/`.

## Use

1. Open the page you want to refresh and click the RefreshGeek icon.
2. Pick how often, then press **Start**. The countdown shows on the icon.
3. To be told about changes, tick **Watch for changes**. Choose **Whole page**, or **One part** and click **Pick on page**, then click the part you care about.
4. To wait for some words, set **Alert me when** to "this text appears" and type the words.
5. Press **Stop** at any time. Tick **Remember for this site** to use the same settings next time.

## How it works

- `background.js` keeps a timer for each tab. It uses the browser's `alarms` so timers carry on even when the browser puts the extension to sleep, and it refreshes any tab that became due while it was asleep.
- After each refresh it reads the text of the page, or of the part you picked, waits for the text to settle and compares it with the last copy. Only a short fingerprint and the last copy of the text are kept, in memory for the session.
- `picker.js` is only added to a page when you click **Pick on page**. It builds a selector that survives reloads (it prefers test ids and names, and skips machine-made class names).
- Reading pages needs access to that site. RefreshGeek asks for it, one site at a time, only when you turn on a feature that needs it.

## Privacy

RefreshGeek has no account, no analytics and sends nothing anywhere. It only reloads the tabs you ask it to. Page text it compares stays in your browser's memory and is cleared when the browser closes. Your saved sites and settings are stored on your own computer.

## Licence

GPL-3.0. Free for everyone, including commercial use.

RefreshGeek is an independent tool made by [TechyGeeksHome](https://techygeekshome.info). Please respect each site's terms: do not set very short timers on sites that ask you not to.
