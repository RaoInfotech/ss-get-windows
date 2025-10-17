'use strict';
const BrowserCDPConnector = require('./browser-cdp-connector');
const WindowsUrlExtractor = require('./windows-url-extractor');
const LinuxUrlExtractor = require('./linux-url-extractor');
const BrowserHistory = require('./get-browser-url');

/**
 * Accurate URL Detector
 * Combines multiple methods to achieve maximum accuracy
 * Priority: CDP > Native APIs > History Matching
 */
class AccurateUrlDetector {
    constructor() {
        this.cdpConnector = new BrowserCDPConnector();
        this.windowsExtractor = new WindowsUrlExtractor();
        this.linuxExtractor = new LinuxUrlExtractor();
        this.browserHistory = new BrowserHistory();
        this.platform = process.platform;
        
        // Browser detection patterns
        this.chromiumBrowsers = [
            'chrome', 'google-chrome', 'google chrome',
            'edge', 'microsoft edge', 'msedge',
            'brave', 'brave browser',
            'opera', 'opera gx',
            'vivaldi',
            'chromium',
            'yandex'
        ];

        this.firefoxBrowsers = [
            'firefox', 'mozilla firefox',
            'waterfox',
            'pale moon',
            'tor browser'
        ];
    }

    /**
     * Main method to get accurate URL from active window
     * @param {Object} windowInfo - Window information from active-win
     * @param {string} browserName - Browser name from browser list
     * @returns {Promise<Object>} - { url: string, method: string, confidence: number }
     */
    async getAccurateUrl(windowInfo, browserName) {
        if (!windowInfo || !windowInfo.owner) {
            return { url: null, method: 'none', confidence: 0 };
        }

        // Check if it's already a browser with URL (some active-win versions provide this)
        if (windowInfo.url) {
            return { url: windowInfo.url, method: 'active-win-direct', confidence: 100 };
        }

        const browserType = this.getBrowserType(browserName || windowInfo.owner.name);
        const processId = windowInfo.owner.processId;

        // Method 1: Chrome DevTools Protocol (Highest accuracy for Chromium browsers)
        if (browserType === 'chromium') {
            const cdpUrl = await this.getUrlFromCDP(browserName, processId, windowInfo.title);
            if (cdpUrl) {
                return { url: cdpUrl, method: 'chrome-devtools-protocol', confidence: 100 };
            }
        }

        // Method 2: Platform-specific native API extraction
        const nativeUrl = await this.getUrlFromNativeApi(windowInfo);
        if (nativeUrl) {
            return { url: nativeUrl, method: 'native-api', confidence: 95 };
        }

        // Method 3: Enhanced title parsing (extracts URL directly from title)
        const titleUrl = await this.getUrlFromTitle(windowInfo.title);
        if (titleUrl) {
            return { url: titleUrl, method: 'title-extraction', confidence: 85 };
        }

        // Method 4: Improved history matching (fallback)
        const historyUrl = await this.getUrlFromHistory(browserName, windowInfo.title);
        if (historyUrl) {
            return { url: historyUrl, method: 'history-matching', confidence: 70 };
        }

        // Method 5: Domain extraction from title (lowest accuracy)
        const domain = this.browserHistory.getDomainFromTitle(windowInfo.title);
        if (domain) {
            return { url: `https://${domain}`, method: 'domain-extraction', confidence: 50 };
        }

        return { url: null, method: 'none', confidence: 0 };
    }

    /**
     * Gets URL using Chrome DevTools Protocol
     * @param {string} browserName
     * @param {number} processId
     * @param {string} windowTitle
     * @returns {Promise<string|null>}
     */
    async getUrlFromCDP(browserName, processId, windowTitle) {
        try {
            return await this.cdpConnector.getActiveTabUrl(browserName, processId, windowTitle);
        } catch (error) {
            console.error('CDP method failed:', error.message);
            return null;
        }
    }

    /**
     * Gets URL using platform-specific native APIs
     * @param {Object} windowInfo
     * @returns {Promise<string|null>}
     */
    async getUrlFromNativeApi(windowInfo) {
        try {
            if (this.platform === 'win32') {
                return await this.windowsExtractor.getUrlFromWindow(windowInfo);
            } else if (this.platform === 'linux') {
                return await this.linuxExtractor.getUrlFromWindow(windowInfo);
            } else if (this.platform === 'darwin') {
                // macOS would need AppleScript/JXA implementation
                return null;
            }
            return null;
        } catch (error) {
            console.error('Native API method failed:', error.message);
            return null;
        }
    }

    /**
     * Enhanced URL extraction from window title
     * @param {string} title
     * @returns {Promise<string|null>}
     */
    async getUrlFromTitle(title) {
        if (!title) return null;

        try {
            // Pattern 1: Full URL in title
            const fullUrlMatch = title.match(/(https?:\/\/[^\s<>"{}|\\^`\[\]]+)/i);
            if (fullUrlMatch) {
                return this.cleanUrl(fullUrlMatch[1]);
            }

            // Pattern 2: Domain with path (e.g., "google.com/search?q=...")
            const domainPathMatch = title.match(/([a-z0-9-]+\.[a-z]{2,}(?:\.[a-z]{2,})?(?:\/[^\s<>"{}|\\^`\[\]]*)?)/i);
            if (domainPathMatch) {
                let url = domainPathMatch[1];
                if (!url.startsWith('http')) {
                    url = 'https://' + url;
                }
                return this.cleanUrl(url);
            }

            // Pattern 3: URL without protocol (e.g., "www.example.com")
            const wwwMatch = title.match(/\b(www\.[a-z0-9-]+\.[a-z]{2,}(?:\.[a-z]{2,})?(?:\/[^\s]*)?)/i);
            if (wwwMatch) {
                return this.cleanUrl('https://' + wwwMatch[1]);
            }

            return null;
        } catch (error) {
            return null;
        }
    }

    /**
     * Gets URL from browser history (improved version)
     * @param {string} browserName
     * @param {string} title
     * @returns {Promise<string|null>}
     */
    async getUrlFromHistory(browserName, title) {
        try {
            if (!browserName || !title) return null;

            const history = await this.browserHistory.getBrowserHistoryByName(browserName, title);
            
            if (history && history.length > 0) {
                // Sort by last visit time to get most recent
                const sortedHistory = history.sort((a, b) => {
                    const timeA = a.last_visit_time || a.last_visit_date || 0;
                    const timeB = b.last_visit_time || b.last_visit_date || 0;
                    return timeB - timeA;
                });

                return sortedHistory[0].url || null;
            }

            return null;
        } catch (error) {
            console.error('History matching method failed:', error.message);
            return null;
        }
    }

    /**
     * Determines browser type
     * @param {string} browserName
     * @returns {string} - 'chromium', 'firefox', or 'unknown'
     */
    getBrowserType(browserName) {
        if (!browserName) return 'unknown';

        const lowerName = browserName.toLowerCase();

        if (this.chromiumBrowsers.some(b => lowerName.includes(b))) {
            return 'chromium';
        }

        if (this.firefoxBrowsers.some(b => lowerName.includes(b))) {
            return 'firefox';
        }

        return 'unknown';
    }

    /**
     * Cleans and validates URL
     * @param {string} url
     * @returns {string|null}
     */
    cleanUrl(url) {
        if (!url) return null;

        try {
            // Remove trailing punctuation and whitespace
            url = url.replace(/[.,;:!?)\]}>]+$/, '').trim();

            // Parse and reconstruct URL
            const parsedUrl = new URL(url);
            
            // Return origin for cleaner URLs
            return parsedUrl.origin + parsedUrl.pathname + parsedUrl.search;
        } catch (error) {
            return null;
        }
    }

    /**
     * Tests all detection methods and returns results
     * Useful for debugging and validation
     * @param {Object} windowInfo
     * @param {string} browserName
     * @returns {Promise<Object>}
     */
    async testAllMethods(windowInfo, browserName) {
        const results = {
            cdp: null,
            nativeApi: null,
            titleExtraction: null,
            historyMatching: null,
            domainExtraction: null
        };

        try {
            const browserType = this.getBrowserType(browserName || windowInfo.owner.name);
            
            if (browserType === 'chromium') {
                results.cdp = await this.getUrlFromCDP(browserName, windowInfo.owner.processId, windowInfo.title);
            }

            results.nativeApi = await this.getUrlFromNativeApi(windowInfo);
            results.titleExtraction = await this.getUrlFromTitle(windowInfo.title);
            results.historyMatching = await this.getUrlFromHistory(browserName, windowInfo.title);
            results.domainExtraction = this.browserHistory.getDomainFromTitle(windowInfo.title);

            return results;
        } catch (error) {
            console.error('Test all methods error:', error.message);
            return results;
        }
    }

    /**
     * Gets system capabilities and available methods
     * @returns {Promise<Object>}
     */
    async getCapabilities() {
        const capabilities = {
            platform: this.platform,
            cdp: false,
            nativeApi: false,
            historyMatching: true,
            availableTools: {}
        };

        // Check CDP availability
        try {
            const port = await this.cdpConnector.getDebuggingPort('chrome', 0);
            capabilities.cdp = port !== null;
        } catch (error) {
            capabilities.cdp = false;
        }

        // Check platform-specific tools
        if (this.platform === 'linux') {
            capabilities.availableTools = await this.linuxExtractor.checkAvailableTools();
            capabilities.nativeApi = Object.values(capabilities.availableTools).some(v => v);
        } else if (this.platform === 'win32') {
            capabilities.nativeApi = true; // PowerShell is always available on Windows
        }

        return capabilities;
    }

    /**
     * Clears all caches
     */
    clearCache() {
        this.cdpConnector.clearCache();
    }
}

module.exports = AccurateUrlDetector;

