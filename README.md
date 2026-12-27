<div align="center">

<img src="resources/other/nora_logo_banner.webp" alt="NoraX Logo">

# NoraX

### An elegant music player for the modern desktop

Built with Electron, React, Rust (`audio-engine`), and PGlite • Inspired by [Oto Music](https://play.google.com/store/apps/details?id=com.piyush.music&gl=us)

![GitHub all releases](https://img.shields.io/github/downloads/kleqing/NoraX/total?label=all%20time%20downloads&style=for-the-badge)
![GitHub release (latest by date)](https://img.shields.io/github/downloads/kleqing/NoraX/latest/total?style=for-the-badge)
![GitHub package.json version](https://img.shields.io/github/package-json/v/kleqing/NoraX?color=blue&label=latest%20version&style=for-the-badge)

[![GitHub license](https://img.shields.io/github/license/kleqing/NoraX?style=for-the-badge)](https://github.com/kleqing/NoraX/blob/main/LICENSE.txt)
[![GitHub issues](https://img.shields.io/github/issues/kleqing/NoraX?style=for-the-badge)](https://github.com/kleqing/NoraX/issues)
![GitHub Workflow Status](https://img.shields.io/github/actions/workflow/status/kleqing/NoraX/build.yml?branch=main&style=for-the-badge)

[Download](https://github.com/kleqing/NoraX/releases/latest) • [Features](#-features) • [Build Guide](#-build-from-source) • [Changelog](/CHANGELOG.md)

</div>

---

## 🎯 Why NoraX?

NoraX reimagines desktop music playback with thoughtful design and powerful features. Built to overcome the limitations of default music apps, it provides an intuitive and beautiful experience that puts your music front and center.

![NoraX Banner Artwork](/resources/other/artwork%200.webp)

## ✨ Features

**Library Management**

- ✅ Organize songs, artists, albums, folders, and playlists with ease
- ✅ Fast startup folder scanning, live directory watching, and PGlite-backed storage
- ✅ Advanced search with smart song filters
- ✅ Edit song metadata and album art easily and conveniently[^3]

**Listening Experience**

- ✅ High-fidelity native Rust audio engine (`audio-engine`) with smooth volume ramping, gapless playback, and hardware device switching
- ✅ 10-band parametric equalizer with preset management and pitch-preserving playback speed control (0.25x–4.0x)
- ✅ Sing along with synced and word-level karaoke lyrics[^1] + built-in lyrics editor
- ✅ Discord Rich Presence integration
- ✅ Mini-player mode, system tray / hide-on-close support, and OS media controls integration

**Personalization**

- ✅ Keep favorite songs and artists close to you
- ✅ Read your favorite artist's biography
- ✅ Create playlists that meet your needs
- ✅ Personalized music recommendations, song radio, and Smart Auto-Play[^2]
- ✅ In-app release notes and changelog viewer

**Customization**

- ✅ Switch between Light and Dark themes, plus dynamic artwork-based themes and configurable UI zoom

![Latest Version Artwork](/resources/other/release%20artworks/whats-new-v3.1.0-stable.webp)

Check out the [changelog](/CHANGELOG.md) to see what's new in the latest release.

## 📥 Download

Go to the **[Releases page](https://github.com/kleqing/NoraX/releases) > Assets > Choose your platform** or [download the latest version directly](https://github.com/kleqing/NoraX/releases/latest).

> [!NOTE]
> **macOS Unsigned Builds:** NoraX's macOS builds are currently not notarized with an Apple Developer certificate. Gatekeeper may block the app or show _"NoraX is damaged and can't be opened"_ after moving it to `/Applications`. Remove the quarantine extended attribute before launching:
>
> ```bash
> xattr -cr /Applications/NoraX.app
> ```

## 📸 Gallery

![Support for Online and Offline Lyrics](/resources/other/artwork%201.webp)

![Switch between Dark and Light Modes](/resources/other/artwork%202.webp)

![Organize your music library with ease](/resources/other/artwork%203.webp)

![See how your favorite artists appear on songs and albums](/resources/other/artwork%204.webp)

![Keep your favorites closer to you](/resources/other/artwork%205.webp)

![Search through your music library easily and efficiently](/resources/other/artwork%206.webp)

![Edit song metadata and organize your library](/resources/other/artwork%207.webp)

![Listen with the mini player](/resources/other/artwork%208.webp)

## 🛠 Build From Source

### Prerequisites

- **Node.js** (LTS recommended) and **npm**
- **Rust toolchain** (`rustup` / `cargo`) to compile the native `audio-engine`

### Steps

Clone the repository

```bash
git clone https://github.com/kleqing/NoraX
```

Navigate to project folder

```bash
cd NoraX
```

Install dependencies

```bash
npm install
```

Build native audio engine

```bash
npm run build:engine
```

Launch in development mode (builds debug audio engine + starts Electron & Vite)

```bash
npm run dev
```

Or build for production

```bash
npm run build
```

> [!TIP]
> If you encounter issues (such as `Error: Electron uninstall` or audio engine build errors), check out the [Troubleshooting Guide](docs/TROUBLESHOOTING.md).

## 🙏 Credits

NoraX is a fork of **Nora**, originally created by **Sandakan Nipunajith**:

- Original project: [Sandakan/Nora](https://github.com/Sandakan/Nora)
- Based on Nora by Sandakan Nipunajith
- Inspired by [Oto Music for Android](https://play.google.com/store/apps/details?id=com.piyush.music&gl=us) by Piyush Mamidwar

NoraX keeps the original MIT license and copyright notices. See [LICENSE.txt](/LICENSE.txt) for details.

## 🤝 Feedback & Contributing

Have feedback, bug reports, or feature requests? Open an issue on [GitHub Issues](https://github.com/kleqing/NoraX/issues).

---

<div align="center">

Made with ❤️ by NoraX Contributors  
Based on Nora by Sandakan Nipunajith

_All songs, artists, albums, and cover art used in demonstrations are property of their respective owners and used for illustrative purposes only. All copyrights are respected._

</div>

---

[^1]: Song lyrics use the [SongLyrics](https://www.npmjs.com/package/songlyrics) package and an implementation from the [MxLRC](https://github.com/fashni/MxLRC) package.

[^2]: Personalized shuffles and playlists are generated by analyzing listening patterns and play counts.

[^3]: Currently, the app only supports editing MP3 files due to dependency limitations.
