# BigQuery Releases Hub 🚀

A premium, glassmorphic dark-mode web application built with **Python Flask** and **Vanilla Frontend (HTML/JS/CSS)** that parses the official Google Cloud BigQuery release notes and provides an interactive interface for searching, filtering, and composing social media posts.

---

## 🌟 Features

* **Granular Feed Parsing**: Daily compound feed updates are segmented into individual, tag-categorized cards (*Feature*, *Announcement*, *Fixed*, *Issue*, *Deprecated*, *Changed*).
* **Smart Memory Cache**: Implements an in-memory caching mechanism (5-minute TTL) to avoid hitting Google's RSS servers repeatedly, boosting loading speed and avoiding rate limits.
* **Instant Client-Side Filter & Search**: 
  * Filter immediately by clicking category tags.
  * Real-time search query matching with visual text highlighting.
* **X/Twitter Web Composer Integration**: 
  * Auto-generates a post template carrying the category badge, summary content, and source reference link.
  * Interactive live tweet composer and visual preview.
  * Real-time character validator that handles standard Twitter `t.co` URL auto-compression (forces links to exactly 23 characters for counting accuracy).
* **Responsive Styling**: Pure vanilla CSS featuring smooth gradients, glassmorphism, responsive grid layouts, and micro-animations.

---

## 🛠️ Tech Stack

* **Backend**: Python 3.11, Flask, BeautifulSoup4 (`bs4`), ElementTree
* **Frontend**: Vanilla HTML5, CSS3 (Custom Variables, Keyframe Animations), JavaScript (ES6, Fetch API)

---

## 📁 Project Structure

```
bq-releases-notes/
│
├── static/
│   ├── css/
│   │   └── style.css      # Core styles (glassmorphic dark theme)
│   └── js/
│       └── app.js         # Frontend controller, search, cache & Twitter Composer
│
├── templates/
│   └── index.html         # Main dashboard markup
│
├── .gitignore             # Standard Python / Flask git excludes
├── README.md              # Project documentation
└── app.py                 # Flask server, Atom feed scraper, cache, & API
```

---

## 🚀 Getting Started

### Prerequisites
Make sure you have Python installed. You can check your version using:
```bash
py --version
```

### Installation

1. Clone the repository:
   ```bash
   git clone https://github.com/quyen4444/antigravity-event-talks-app.git
   cd antigravity-event-talks-app
   ```

2. Install dependencies (Flask, requests, and BeautifulSoup4):
   ```bash
   py -m pip install Flask requests beautifulsoup4
   ```

### Running the App

Start the Flask server locally:
```bash
py app.py
```

Open your browser and navigate to:
```
http://127.0.0.1:5000
```

---

## 📝 Usage Guide

* **Search**: Use the dashboard search box to instantly search through the body text of all releases.
* **Filter**: Click the dynamic category tags under the search bar to show only updates of a specific type (e.g., *Feature*).
* **Refresh**: Click the 🔄 icon in the top right to force-fetch fresh data from Google's servers.
* **Share**: Click **Compose Tweet** on any card to draft and format a tweet, preview it in a simulated timeline layout, and launch it directly to Twitter/X with one click.
