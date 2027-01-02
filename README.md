<div align="center">

<img src="https://raw.githubusercontent.com/techygeekshome/RefreshGeek/main/icons/icon128.png" alt="RefreshGeek logo" width="96" height="96">

# RefreshGeek: Auto Refresh Page

**Auto refresh any tab on a timer, with a countdown on the icon. Watch a page or one part of it and get an alert when it changes.**

[![Version](https://img.shields.io/github/v/release/techygeekshome/RefreshGeek?label=version&color=4c9bff)](https://github.com/techygeekshome/RefreshGeek/releases)
[![Platform](https://img.shields.io/badge/browser-Chrome%20%7C%20Edge%20%7C%20Firefox-0078d4)](#%EF%B8%8F-download--install)
[![License](https://img.shields.io/badge/license-GPL--3.0-3fb950)](LICENSE)
[![Made by TechyGeeksHome](https://img.shields.io/badge/made%20by-TechyGeeksHome-b191f2)](https://techygeekshome.info/?utm_source=github&utm_medium=referral&utm_campaign=refreshgeek)
[![Support on Ko-fi](https://img.shields.io/badge/support-Ko--fi-ff5e5b)](https://ko-fi.com/techygeekshome)

[Download](#%EF%B8%8F-download--install) · [Features](#-what-it-does) · [Privacy](#-privacy) · [Full guide](https://techygeekshome.info/browser-extensions/refreshgeek/?utm_source=github&utm_medium=referral&utm_campaign=refreshgeek) · [License](#-license)

</div>

---

## 🎬 See it in action

[![RefreshGeek demo video](https://img.youtube.com/vi/F2Fn3n58UiM/maxresdefault.jpg)](https://www.youtube.com/watch?v=F2Fn3n58UiM)

---

Refresh any tab on a timer, with a countdown on the toolbar icon. Watch the whole page, or one part of it, and get a desktop alert when it changes or when the words you are waiting for appear.

The full guide, with every step explained, is on [TechyGeeksHome](https://techygeekshome.info/browser-extensions/refreshgeek/?utm_source=github&utm_medium=referral&utm_campaign=refreshgeek).

## 📸 Screenshots

<p float="left">
  <img src="https://raw.githubusercontent.com/techygeekshome/RefreshGeek/main/screenshots/refreshgeek-alert.jpg" width="49%" />
  <img src="https://raw.githubusercontent.com/techygeekshome/RefreshGeek/main/screenshots/refreshgeek-countdown.jpg" width="49%" />
</p>
<p float="left">
  <img src="https://raw.githubusercontent.com/techygeekshome/RefreshGeek/main/screenshots/refreshgeek-menu.jpg" width="49%" />
  <img src="https://raw.githubusercontent.com/techygeekshome/RefreshGeek/main/screenshots/refreshgeek-pick.jpg" width="49%" />
</p>
<p float="left">
  <img src="https://raw.githubusercontent.com/techygeekshome/RefreshGeek/main/screenshots/refreshgeek-settings.jpg" width="49%" />
  <img src="https://raw.githubusercontent.com/techygeekshome/RefreshGeek/main/screenshots/refreshgeek-sold-out.jpg" width="49%" />
</p>

## ✨ What it does

- **Refresh on a timer**: 10 seconds, 30 seconds, 1, 5 or 15 minutes, or any number of seconds you type.
- **Countdown on the icon**, so you can see when the next refresh is due.
- **Random gap**: vary each wait by a few seconds, so the refreshes do not land like clockwork.
- **Stop by itself**: after a number of refreshes, at a set time, when a change is spotted, or as soon as you click, type or scroll on the page.
- **Hard refresh** to skip the browser's cache, and **keep my place** to go back to where you had scrolled to.
- **Watch for changes**: the whole page or one part you pick by clicking it. Get an alert when anything changes, when some text appears (such as "In stock") or when some text disappears (such as "Sold out").
- **Desktop notification** with the new text, and the tab title flashes until you look at it. Click the notification to jump to the tab.
- **Remember for this site**: open the site again later and RefreshGeek starts with the same settings. The **Saved sites** page lists them.

## 🚫 What it won't do

- It does not refresh pages in the background on a server. The tab has to be open in your browser.
- It cannot read browser pages (like settings or the extension store), so watching, keeping your place and stopping when you use the page are off there. Plain timed refreshes still work.
- Very short timers (under 30 seconds) rely on the browser keeping RefreshGeek awake. Chromium browsers can delay a refresh by a few seconds when the computer is busy or asleep.

## ⬇️ Download & install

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

## 🧭 How to use

1. Open the page you want to refresh and click the RefreshGeek icon.
2. Pick how often, then press **Start**. The countdown shows on the icon.
3. To be told about changes, tick **Watch for changes**. Choose **Whole page**, or **One part** and click **Pick on page**, then click the part you care about.
4. To wait for some words, set **Alert me when** to "this text appears" and type the words.
5. Press **Stop** at any time. Tick **Remember for this site** to use the same settings next time.

## ⚙️ How it works

- `background.js` keeps a timer for each tab. It uses the browser's `alarms` so timers carry on even when the browser puts the extension to sleep, and it refreshes any tab that became due while it was asleep.
- After each refresh it reads the text of the page, or of the part you picked, waits for the text to settle and compares it with the last copy. Only a short fingerprint and the last copy of the text are kept, in memory for the session.
- `picker.js` is only added to a page when you click **Pick on page**. It builds a selector that survives reloads (it prefers test ids and names, and skips machine-made class names).
- Reading pages needs access to that site. RefreshGeek asks for it, one site at a time, only when you turn on a feature that needs it.

## 🔒 Privacy

RefreshGeek has no account, no analytics and sends nothing anywhere. It only reloads the tabs you ask it to. Page text it compares stays in your browser's memory and is cleared when the browser closes. Your saved sites and settings are stored on your own computer.

Guides and See what's new are links to our website. They are built in, and a page opens only when you click one. The link says which extension it came from, so we can count visits. It says nothing about you, and the extension itself sends nothing to us.

## ☕ Support

RefreshGeek is free and always will be. If it saved you some time, you can [buy us a coffee on Ko-fi](https://ko-fi.com/techygeekshome). Welcome, but never expected.

## 🐛 Support & contributing

Found a bug or have a request? [Open an issue](https://github.com/techygeekshome/RefreshGeek/issues) or [get in touch](https://techygeekshome.info/contact/?utm_source=github&utm_medium=referral&utm_campaign=refreshgeek). Pull requests are welcome.

## 📄 License

GPL-3.0. Free for everyone, including commercial use.

RefreshGeek is an independent tool made by [TechyGeeksHome](https://techygeekshome.info/?utm_source=github&utm_medium=referral&utm_campaign=refreshgeek). Please respect each site's terms: do not set very short timers on sites that ask you not to.

© 2026 TechyGeeksHome.

---

<div align="center">

Made with ❤️ by [**TechyGeeksHome**](https://techygeekshome.info/?utm_source=github&utm_medium=referral&utm_campaign=refreshgeek)

[Website](https://techygeekshome.info/?utm_source=github&utm_medium=referral&utm_campaign=refreshgeek) · [YouTube](https://www.youtube.com/channel/UCtEuFj1SMLiuRoucD1hv8dA) · [X](https://x.com/TechyGeeks1) · [Instagram](https://www.instagram.com/andrewarmstrongtgh/)

</div>
