# VoiceBridge – AI-Powered Multilingual Translation Platform

**Tagline:** *Connecting Worlds Through Words.*

VoiceBridge is a full-stack multilingual text and voice translation web application built for the **CodeAlpha Artificial Intelligence Internship (Task 1 – Language Translation Tool)**. It pairs an **Angular + Angular Material** frontend with a **Java Spring Boot** REST API integrated with the **MyMemory Translation API**—requiring no API key for standard translation while supporting UTF-8 regional scripts, automatic language detection, multi-language output, speech-to-text, text-to-speech, local history, privacy mode, and light/dark themes.

---

## Table of Contents

1. [Overview](#overview)
2. [Features](#features)
3. [Technology Stack](#technology-stack)
4. [System Architecture](#system-architecture)
5. [Project Folder Structure](#project-folder-structure)
6. [Prerequisites](#prerequisites)
7. [Configuration & Running Locally (Windows PowerShell)](#configuration--running-locally-windows-powershell)
8. [REST API Documentation](#rest-api-documentation)
9. [Privacy & External Service Disclosure](#privacy--external-service-disclosure)
10. [Testing](#testing)
11. [Screenshots](#screenshots)
12. [Limitations](#limitations)
13. [Developer Information](#developer-information)

---

## Overview

VoiceBridge enables users to translate text and spoken phrases seamlessly across global and regional Indian scripts—including **English, Tamil, Hindi, Telugu, Malayalam, Kannada, Bengali, Marathi, Gujarati, Punjabi, Urdu, French, German, Spanish, Arabic, Japanese, Korean, Russian, and Chinese (`zh-CN`, `zh-TW`)**, covering 35 curated ISO 639-1 / RFC 3066 languages.

---

## Features

### Text Translation
- Side-by-side source and target panels (responsive vertical stacking on mobile).
- Automatic source language detection (`Autodetect`) with confidence score display.
- Searchable language dropdowns with native script labels and RTL/LTR direction support.
- Source and target language swap (`Ctrl + Shift + S`).
- Real-time character counter (`500` characters per MyMemory query).
- Clear input/output, one-click clipboard copy, and UTF-8 `.txt` file download.
- Processing latency indicator (`ms`) and keyboard shortcuts (`Ctrl + Enter` to translate, `Esc` to stop audio).

### Voice Features
- Microphone dictation via **Browser Web Speech API** (`SpeechRecognition` / `webkitSpeechRecognition`).
- Text-to-speech playback for both source and translated text via **Browser Speech Synthesis API**.
- Automatic selection of a matching device voice for the active language, with disabled/unavailable feedback when no matching voice is installed locally.
- Graceful handling of denied microphone permissions and unsupported browsers.

### Multi-Language Translation
- Translate a single input into up to **10 target languages** via `POST /api/translate`.
- Quick language-group presets (*Indian Languages*, *European Mix*, *East Asian*) and searchable target picker.
- Individual output cards displaying language name, translated text, copy button, speaker button, and TXT download.

### Translation History & Privacy Mode
- Persistent local history stored in browser `localStorage` with original text, translated text, source/target languages, and timestamp.
- Instant keyword/language search, one-click reuse in the Translator workspace, individual delete, and confirmed Clear All.
- **Privacy Mode** prevents saving new translations to `localStorage` while clearly disclosing that text is still transmitted to the external MyMemory translation service.

### UI/UX & Reliability
- Custom **VoiceBridge** waveform + bridge SVG logo and favicon.
- Navy Blue (`#102B46`), Teal (`#0D9488`), Off-white (`#F8FAFC`), and Light Teal (`#2DD4BF`) palette.
- Light and dark mode toggle synchronized with OS preference and `<meta name="color-scheme">`.
- Graceful handling of API errors, unsupported languages, 500-character query limits, and MyMemory daily usage limits (`HTTP 429`).

---

## Technology Stack

| Layer | Technology |
| :--- | :--- |
| **Frontend** | Angular 21 (Standalone Components), TypeScript, RxJS, SCSS |
| **UI Components** | Angular Material (Material 3 theming & icons) |
| **Voice APIs** | Browser Web Speech API & Speech Synthesis API |
| **Local Storage** | Browser `localStorage` |
| **Backend** | Java 21, Spring Boot 4.1.3, Spring Web MVC, Spring Validation |
| **Build Tool** | Maven (with Maven Wrapper `mvnw` / `mvnw.cmd`) |
| **Translation Engine** | MyMemory Translation REST API (`https://api.mymemory.translated.net/get`) |
| **Communication** | JSON over REST (`/api/*`) via Angular dev proxy (`proxy.conf.json`) |

---

## System Architecture

```text
+-----------------------------------+       REST / JSON (/api/*)       +-----------------------------------+
|        Angular 21 Frontend        |  ----------------------------->  |       Spring Boot 4 Backend       |
|  - Translator & Multi-Lang Pages  |                                  |  - Health / Language / Translate  |
|  - Angular Material + Light/Dark  |  <-----------------------------  |  - Bean Validation & Error Advice |
|  - Web Speech & Synthesis APIs    |     Angular Proxy (:4200->8080)  |  - Curated Language Catalog       |
|  - localStorage History + Privacy |                                  |  - MyMemoryClient (UTF-8 GET)     |
+-----------------------------------+                                  +-----------------+-----------------+
                                                                                         |
                                                                            HTTPS GET /get?q=...&langpair=...
                                                                                         v
                                                                       +-----------------------------------+
                                                                       |     MyMemory Translation API      |
                                                                       |  - Key-less free translation      |
                                                                       |  - Autodetect & crowd/MT matches  |
                                                                       +-----------------------------------+
```

---

## Project Folder Structure

```text
CodeAlpha_Internship/
└── Task_1_VoiceBridge/
    ├── frontend/
    │   ├── public/
    │   │   ├── favicon.ico
    │   │   └── favicon.svg
    │   ├── src/
    │   │   ├── app/
    │   │   │   ├── components/
    │   │   │   ├── models/
    │   │   │   ├── pages/
    │   │   │   │   ├── translator/
    │   │   │   │   ├── multi-language/
    │   │   │   │   ├── history/
    │   │   │   │   └── about/
    │   │   │   ├── services/
    │   │   │   ├── shared/
    │   │   │   └── app.routes.ts / app.config.ts / app.ts
    │   │   ├── environments/
    │   │   ├── index.html
    │   │   └── styles.scss
    │   ├── angular.json
    │   ├── package.json
    │   └── proxy.conf.json
    ├── backend/
    │   ├── src/
    │   │   ├── main/java/com/voicebridge/
    │   │   │   ├── client/MyMemoryClient.java
    │   │   │   ├── config/
    │   │   │   ├── controller/
    │   │   │   ├── dto/
    │   │   │   ├── exception/
    │   │   │   ├── service/
    │   │   │   └── VoiceBridgeApplication.java
    │   │   ├── main/resources/application.yml
    │   │   └── test/java/com/voicebridge/
    │   ├── mvnw / mvnw.cmd
    │   └── pom.xml
    ├── screenshots/
    ├── .env.example
    ├── .gitignore
    └── README.md
```

---

## Prerequisites

- **Java Development Kit (JDK):** Java 21 (Eclipse Temurin 21 or compatible)
- **Node.js & npm:** Node.js v20+ / v24+ and npm 10+
- **Maven:** Included via `backend/mvnw.cmd` (no separate global Maven install required)
- **No API Key Required:** MyMemory basic translation works out of the box with zero credentials.

---

## Configuration & Running Locally (Windows PowerShell)

### 1. Start the Backend (Terminal 1)
```powershell
$env:JAVA_HOME = "C:\Users\Rithika BS\.jdks\jdk-21.0.13.1+2"
$env:PATH = "$env:JAVA_HOME\bin;$env:PATH"

# Optional: set a contact email to increase MyMemory's free daily limit (5,000 -> 50,000 chars/day)
# $env:MYMEMORY_CONTACT_EMAIL = "you@example.com"

cd "c:\Projects\Voice Bridge\Task_1_VoiceBridge\backend"
.\mvnw.cmd spring-boot:run
```

The backend API starts at `http://localhost:8080`.

### 2. Start the Frontend (Terminal 2)
```powershell
cd "c:\Projects\Voice Bridge\Task_1_VoiceBridge\frontend"
npm install
npm start
```

Open **`http://localhost:4200`** in Google Chrome or Microsoft Edge. Angular automatically proxies `/api/*` requests to `http://localhost:8080`.

---

## REST API Documentation

### `GET /api/health`
Returns service health and active provider metadata (`MyMemory`).

### `GET /api/languages`
Returns the curated catalog of 35 supported languages (`en`, `ta`, `hi`, `te`, `ml`, `kn`, `bn`, `mr`, `zh-CN`, `zh-TW`, `fr`, `de`, `es`, `ar`, `ja`, `ko`, `ru`, etc.).

### `POST /api/translate`
Translates text (`1–500` characters) from `sourceLanguage` (or `"auto"` for automatic detection) into 1–10 `targetLanguages`.

**Request:**
```json
{
  "text": "Good morning",
  "sourceLanguage": "auto",
  "targetLanguages": ["ta", "hi"]
}
```

### `POST /api/detect`
Detects the source language of the supplied text (`1–500` characters) via MyMemory `Autodetect`.

---

## Privacy & External Service Disclosure

- Translation history is stored strictly in your browser's `localStorage` and can be paused at any time with **Privacy Mode**.
- Enabling **Privacy Mode** prevents saving new entries in `localStorage`, **but translation text is still sent over HTTPS to the external MyMemory Translation API for processing**.

---

## Testing

### Backend Unit & Integration Tests
```powershell
cd "c:\Projects\Voice Bridge\Task_1_VoiceBridge\backend"
.\mvnw.cmd test
```

### Frontend Build & Unit Tests
```powershell
cd "c:\Projects\Voice Bridge\Task_1_VoiceBridge\frontend"
npm run build
npx ng test --watch=false
```

---

## Screenshots

See [screenshots/README.md](screenshots/README.md) for screenshot filenames and instructions.

---

## Limitations

- MyMemory enforces a **500-character limit per translation query** and an anonymous daily free quota (5,000 characters/day without `MYMEMORY_CONTACT_EMAIL`, or 50,000 characters/day with an optional contact email).
- Because MyMemory combines human translation memory with machine translation, some language pairs may reflect community-contributed phrasing.
- Browser speech-to-text (`SpeechRecognition`) works best in Chromium browsers (Chrome, Edge) and requires microphone permission; browser text-to-speech (`speechSynthesis`) depends on voices installed on the user's device.

---

## Developer Information

- **Developer:** Rithika B S
- **Internship:** CodeAlpha Artificial Intelligence Internship
- **Task:** Task 1 – AI-Powered Language Translation Tool (**VoiceBridge**)
