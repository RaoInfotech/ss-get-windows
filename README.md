# SuperSee Windows - Active Window & Browser URL Tracker

[![npm version](https://badge.fury.io/js/supersee-windows.svg)](https://badge.fury.io/js/supersee-windows)
[![License: ISC](https://img.shields.io/badge/License-ISC-blue.svg)](https://opensource.org/licenses/ISC)

A powerful Node.js package that detects the currently active window on your system and intelligently retrieves the URL of browser tabs by accessing browser history databases. This package seamlessly integrates `active-win` and `electron-browser-history` libraries to provide real-time tracking of user activity across multiple browsers.

## 📋 Table of Contents

- [Features](#features)
- [Prerequisites](#prerequisites)
- [Installation](#installation)
- [Quick Start](#quick-start)
- [API Documentation](#api-documentation)
- [Architecture](#architecture)
- [Supported Browsers](#supported-browsers)
- [How It Works](#how-it-works)
- [Development Setup](#development-setup)
- [Project Structure](#project-structure)
- [Contributing](#contributing)
- [Troubleshooting](#troubleshooting)
- [License](#license)

## ✨ Features

- **Active Window Detection**: Real-time detection of the currently active window on Windows OS
- **Multi-Browser Support**: Works with 20+ browsers including Chrome, Firefox, Edge, Brave, Opera, and more
- **URL Retrieval**: Extracts the current URL from browser history databases
- **Browser List Management**: Configurable browser list with persistent storage
- **Cross-Browser History Access**: Supports both Chromium-based and Mozilla-based browsers
- **Smart Title Matching**: Intelligent title cleaning and matching algorithms
- **Memory Efficient**: Temporary database file handling with automatic cleanup
- **Non-Intrusive**: Works without browser extensions or modifications

## 🔧 Prerequisites

Before you begin, ensure you have met the following requirements:

- **Node.js**: Version 14.x or higher
- **npm**: Version 6.x or higher
- **Operating System**: Windows (currently Windows-only support)
- **Browser History Access**: Read permissions to browser history databases
- **SQLite**: Handled automatically through `better-sqlite3` dependency

## 📦 Installation

### Using npm

```bash
npm install supersee-windows
```

### From Source

```bash
git clone https://github.com/HimanshuInRaoInfo/supersee-windows.git
cd supersee-windows
npm install
```

## 🚀 Quick Start

### Basic Usage

```javascript
const GetSuperseeWindow = require('supersee-windows');

// Initialize the package
const superseeWindow = new GetSuperseeWindow();

// Set up browser list (first-time setup)
const browserList = [
  { title: "Google Chrome" },
  { title: "Mozilla Firefox" },
  { title: "Microsoft Edge" },
  { title: "Brave" }
];

superseeWindow.setBrowsersList(browserList);

// Get active window with URL
async function trackActiveWindow() {
  try {
    const activeWindow = await superseeWindow.getActiveWindowWithUrl();
    console.log(activeWindow);
  } catch (error) {
    console.error("Error:", error);
  }
}

trackActiveWindow();
```

### Continuous Monitoring

```javascript
const GetSuperseeWindow = require('supersee-windows');
const superseeWindow = new GetSuperseeWindow();

// Monitor active window every 2 seconds
setInterval(async () => {
  const activeWindow = await superseeWindow.getActiveWindowWithUrl();
  
  if (activeWindow && activeWindow.isBrowser) {
    console.log(`Browser: ${activeWindow.owner.name}`);
    console.log(`URL: ${activeWindow.url}`);
    console.log(`Title: ${activeWindow.title}`);
  } else {
    console.log(`Non-browser application: ${activeWindow?.title || 'Unknown'}`);
  }
}, 2000);
```

## 📚 API Documentation

### Class: `GetSuperseeWindow`

The main class that provides all functionality for tracking active windows and browser URLs.

#### Constructor

```javascript
const superseeWindow = new GetSuperseeWindow();
```

Creates a new instance of the GetSuperseeWindow class.

#### `setBrowsersList(browserLists)`

Saves a list of browsers to monitor.

**Parameters:**

- `browserLists` (Array): Array of browser objects with `title` property

**Returns:**

- Object with status and file path

**Example:**

```javascript
const result = superseeWindow.setBrowsersList([
  { title: "Google Chrome" },
  { title: "Firefox" }
]);
// Returns: { status: "success", filePath: "path/to/browser-list.json" }
```

#### `getBrowserList()`

Retrieves the saved browser list.

**Returns:**

- Array of browser objects

**Example:**

```javascript
const browsers = superseeWindow.getBrowserList();
console.log(browsers); // [{ title: "Google Chrome" }, ...]
```

#### `getActiveWindowWithUrl()` (async)

Gets information about the currently active window and retrieves the URL if it's a browser.

**Returns:**

- Promise with active window information object

**Response Object Structure:**

```javascript
{
  platform: "windows",           // Operating system
  id: 2032686,                   // Window ID
  title: "GitHub - Google Chrome", // Window title
  owner: {
    processId: 14400,            // Process ID
    path: "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    name: "Google Chrome"        // Application name
  },
  bounds: {
    x: 762,                      // X coordinate
    y: 0,                        // Y coordinate
    width: 781,                  // Window width
    height: 822                  // Window height
  },
  memoryUsage: 348274688,        // Memory usage in bytes
  isBrowser: true,               // Whether it's a browser
  url: "https://github.com"      // Current URL (if browser)
}
```

**Example:**

```javascript
const activeWindow = await superseeWindow.getActiveWindowWithUrl();

if (activeWindow.isBrowser) {
  console.log(`Browsing: ${activeWindow.url}`);
} else {
  console.log(`Using: ${activeWindow.owner.name}`);
}
```

## 🏗️ Architecture

### System Design

```text
┌─────────────────────────────────────────────────────────┐
│                   GetSuperseeWindow                     │
│                    (Main Entry Point)                   │
└───────────────┬─────────────────────────────────────────┘
                │
                ├──► FileOperation
                │    └─ Manages browser-list.json
                │
                ├──► GetActiveWindow
                │    └─ Uses active-win library
                │
                └──► GetSuperseeWindowWithActiveWin
                     └─ Extends BrowserHistory
                        └─ Accesses browser SQLite databases
```

### Component Overview

#### 1. **GetSuperseeWindow** (`index.js`)

- Main entry point and orchestrator
- Manages browser list configuration
- Coordinates between active window detection and URL retrieval

#### 2. **FileOperation** (`src/file-operation.js`)

- Handles persistent storage of browser list
- Manages JSON file operations
- Creates data directory if not exists

#### 3. **GetActiveWindow** (`src/get-active-window.js`)

- Wrapper around `active-win` library
- Retrieves currently focused window information
- Returns window metadata (title, process, bounds, etc.)

#### 4. **BrowserHistory** (`src/get-browser-url.js`)

- Core browser history extraction logic
- Supports multiple browser types:
  - **Chromium-based**: Chrome, Edge, Brave, Opera, Vivaldi, Avast
  - **Mozilla-based**: Firefox, SeaMonkey
  - **Maxthon**: Specialized support
- Executes SQL queries on browser SQLite databases
- Implements title cleaning and normalization

#### 5. **GetSuperseeWindowWithActiveWin** (`src/get-suersee-windows.js`)

- Combines active window detection with URL retrieval
- Matches active window against browser list
- Extracts domain from URL
- Handles retry logic for URL retrieval

### Data Flow

```text
1. User calls getActiveWindowWithUrl()
        ↓
2. Get browser list from JSON file
        ↓
3. Detect currently active window
        ↓
4. Match window name against browser list
        ↓
5. If browser → Extract URL from history database
        ↓
6. Clean and normalize title
        ↓
7. Return window object with URL
```

## 🌐 Supported Browsers

This package supports the following browsers:

### Chromium-Based

- Google Chrome
- Microsoft Edge
- Brave Browser
- Opera / Opera GX
- Vivaldi
- Avast Secure Browser
- Chromium
- Epic Privacy Browser
- UC Browser
- Slimjet
- Torch Browser

### Mozilla-Based

- Mozilla Firefox
- Waterfox
- Pale Moon
- SeaMonkey
- Tor Browser

### Others

- Maxthon
- Safari (limited)
- Internet Explorer (legacy)
- Yandex Browser
- Falkon
- Midori
- Netscape

### Browser List Configuration

The default browser list is stored in `data/browser-list.json`. You can customize this list using the `setBrowsersList()` method.

## ⚙️ How It Works

### Step 1: Active Window Detection

The package uses the `active-win` library (a native Node.js addon) to detect the currently focused window. This provides:

- Window title
- Process information
- Window bounds
- Memory usage

### Step 2: Browser Identification

The detected window's process name is matched against the configured browser list. Matching is case-insensitive and supports partial matches.

### Step 3: URL Extraction

If the active window is a browser:

1. **Title Cleaning**: The window title is cleaned to remove browser name, special characters, and excess text
2. **Database Access**: The package locates the browser's history database (SQLite)
3. **Query Execution**: SQL queries are executed to find URLs matching the cleaned title
4. **Result Processing**: The most recent matching URL is extracted and returned

### Step 4: Database Handling

For security and consistency:

- Browser databases are copied to temporary directories (for Chromium browsers)
- Queries are executed on the temporary copy
- Temporary files are automatically cleaned up
- WAL (Write-Ahead Logging) files are handled properly

### Title Cleaning Algorithm

The package implements sophisticated title cleaning:

1. Remove browser name suffixes
2. Handle special characters (ΓÇö, en-dash, etc.)
3. Split by delimiters (-, |, :)
4. Limit to first 5-7 words for long titles
5. Decode URI components
6. Remove quotes and encoding artifacts
7. Browser-specific adjustments (e.g., Edge's "and X more pages")

### SQL Queries

#### Chromium-Based Browsers

```sql
SELECT title, url, last_visit_time
FROM urls 
WHERE title LIKE '%{cleaned_title}%' 
GROUP BY title 
ORDER BY last_visit_time DESC
LIMIT 1;
```

#### Mozilla-Based Browsers

```sql
SELECT DISTINCT URL, 
       datetime(last_visit_date / 1000000, 'unixepoch') AS last_visit_time, 
       url 
FROM moz_places 
WHERE title LIKE '%{cleaned_title}%';
```

## 💻 Development Setup

### Clone the Repository

```bash
git clone https://github.com/HimanshuInRaoInfo/supersee-windows.git
cd supersee-windows
```

### Install Dependencies

```bash
npm install
```

### Dependencies Explained

- **active-win**: Native addon for detecting active windows (custom fork: `ss-active-win`)
- **electron-browser-history**: Browser history extraction (custom fork: `ss-electron-browser-history`)
- **better-sqlite3**: SQLite database interface (installed by electron-browser-history)
- **bindings**: Helper for loading native Node.js addons
- **uuid**: Generating unique IDs for temporary database files

### Run the Example

```bash
npm start
```

This will execute `index.js` which demonstrates the basic functionality.

### Development Workflow

1. Make changes to source files in `src/`
2. Test your changes with `npm start`
3. Check for errors and validate output
4. Create tests for new features
5. Submit a pull request

### Testing with Different Browsers

To test with specific browsers:

```javascript
const GetSuperseeWindow = require('./index');
const superseeWindow = new GetSuperseeWindow();

// Test with a single browser
superseeWindow.setBrowsersList([
  { title: "Google Chrome" }
]);

// Open Chrome and navigate to a website
// Run the tracker
const result = await superseeWindow.getActiveWindowWithUrl();
console.log(result);
```

## 📂 Project Structure

```text
ss-get-windows/
├── data/
│   └── browser-list.json         # Persistent browser list storage
├── src/
│   ├── file-operation.js         # File I/O operations
│   ├── get-active-window.js      # Active window detection wrapper
│   ├── get-browser-url.js        # Browser history extraction
│   └── get-suersee-windows.js    # Main logic combining detection + URL
├── index.js                      # Main entry point and public API
├── package.json                  # Package configuration
├── package-lock.json             # Dependency lock file
└── README.md                     # This file
```

### File Descriptions

#### `index.js`

Main entry point that exports the `GetSuperseeWindow` class. Provides high-level API for:

- Setting browser list
- Getting browser list
- Getting active window with URL

#### `src/file-operation.js`

Handles all file system operations:

- Creating `data/` directory
- Saving browser list to JSON
- Reading browser list from JSON
- Error handling for file operations

#### `src/get-active-window.js`

Wrapper around the `active-win` library:

- Calls native addon to get active window
- Handles errors gracefully
- Returns window metadata

#### `src/get-browser-url.js`

Core browser history logic:

- Database path resolution for each browser
- SQL query construction and execution
- Support for multiple browser types
- Title cleaning and normalization
- Temporary file management
- Domain extraction from titles

#### `src/get-suersee-windows.js`

Orchestrates the complete workflow:

- Matches active window against browser list
- Calls appropriate history extraction method
- Handles retry logic (up to 5 attempts)
- Extracts domain from URL
- Marks windows as browser/non-browser

#### `data/browser-list.json`

Persistent storage for browser configuration:

- Created automatically on first use
- Contains array of browser objects
- Can be manually edited if needed

## 🤝 Contributing

We welcome contributions! Here's how you can help:

### Reporting Bugs

1. Check existing issues to avoid duplicates
2. Create a new issue with:
   - Clear title and description
   - Steps to reproduce
   - Expected vs actual behavior
   - System information (OS, Node version)
   - Relevant logs or error messages

### Suggesting Features

1. Open an issue with the "enhancement" label
2. Describe the feature and its use case
3. Explain why it would be valuable
4. Provide examples if possible

### Submitting Pull Requests

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Make your changes
4. Test thoroughly
5. Commit with clear messages (`git commit -m 'Add amazing feature'`)
6. Push to your fork (`git push origin feature/amazing-feature`)
7. Open a Pull Request

### Code Style Guidelines

- Use meaningful variable and function names
- Add comments for complex logic
- Follow existing code formatting
- Handle errors gracefully
- Write JSDoc comments for public methods

### Adding Browser Support

To add support for a new browser:

1. Identify the browser's history database location
2. Determine the database schema (tables and columns)
3. Add the browser to the `electron-browser-history` fork
4. Write SQL queries for history extraction
5. Add title cleaning rules if needed
6. Test with the actual browser
7. Update `browser-list.json` with the new browser

## 🐛 Troubleshooting

### Common Issues

#### Issue: "No active window found"

**Cause**: No window is currently focused

**Solution**: Ensure a window is active when calling the function

#### Issue: "Failed to retrieve active window"

**Cause**: Permissions issue or `active-win` not installed correctly

**Solution:**

- Reinstall dependencies: `npm install`
- Check Node.js version compatibility
- Run with administrator privileges if needed

#### Issue: "Browser ${browserName} is not supported"

**Cause**: Browser not in the supported list

**Solution:**

- Check the browser name spelling
- Add the browser to `browser-list.json`
- Verify the browser is supported by the package

#### Issue: Empty URL returned for browser

**Cause:**

- Browser history database is locked
- Title doesn't match history entries
- No recent history for that tab

**Solution:**

- Ensure the browser isn't updating its database
- Wait a moment and try again (retry logic helps)
- Check if the page title is unique enough
- Verify history is not disabled in browser settings

#### Issue: "SQLITE_CANTOPEN" error

**Cause**: Cannot access browser database

**Solution:**

- Close the browser completely
- Check file permissions
- Ensure the database path is correct
- Try running as administrator

#### Issue: Package not working on Linux/Mac

**Cause**: Currently Windows-only support

**Solution:**

- This package is designed for Windows
- MacOS/Linux support may be added in future versions
- Check the repository for updates

### Debugging

Enable detailed logging:

```javascript
// Add console logs to track execution
const superseeWindow = new GetSuperseeWindow();

// Override methods to add logging
const originalMethod = superseeWindow.getActiveWindowWithUrl;
superseeWindow.getActiveWindowWithUrl = async function() {
  console.log("Getting active window...");
  const result = await originalMethod.call(this);
  console.log("Result:", JSON.stringify(result, null, 2));
  return result;
};
```

### Performance Considerations

- **Database Queries**: Can be slow for browsers with large history
- **Polling Interval**: Don't poll too frequently (recommended: 2-5 seconds)
- **Memory Usage**: Temporary database files are cleaned up automatically
- **Retry Logic**: Limited to 5 attempts to prevent infinite loops

## 📝 License

This project is licensed under the ISC License.

```text
ISC License

Copyright (c) 2024 Rao Information Technology

Permission to use, copy, modify, and/or distribute this software for any
purpose with or without fee is hereby granted, provided that the above
copyright notice and this permission notice appear in all copies.

THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES
WITH REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF
MERCHANTABILITY AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR
ANY SPECIAL, DIRECT, INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES
WHATSOEVER RESULTING FROM LOSS OF USE, DATA OR PROFITS, WHETHER IN AN
ACTION OF CONTRACT, NEGLIGENCE OR OTHER TORTIOUS ACTION, ARISING OUT OF
OR IN CONNECTION WITH THE USE OR PERFORMANCE OF THIS SOFTWARE.
```

## 🙏 Acknowledgments

- **active-win**: For providing the active window detection functionality
- **electron-browser-history**: For browser history extraction capabilities
- **better-sqlite3**: For SQLite database access
- **Rao Information Technology**: For developing and maintaining this package

## 📞 Support

- **GitHub Issues**: [Report bugs or request features](https://github.com/HimanshuInRaoInfo/supersee-windows/issues)
- **Repository**: [https://github.com/HimanshuInRaoInfo/supersee-windows](https://github.com/HimanshuInRaoInfo/supersee-windows)
- **Author**: Rao Information Technology

## 🔄 Changelog

### Version 1.0.0

- Initial release
- Active window detection
- Multi-browser URL tracking
- Persistent browser list storage
- Support for 20+ browsers

---

Made with ❤️ by Rao Information Technology
