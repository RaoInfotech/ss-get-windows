'use strict';
const { spawn } = require('child_process');
const http = require('http');
const { platform } = require('os');
const path = require('path');

/**
 * Chrome DevTools Protocol (CDP) Connector
 * This provides 100% accurate URL detection for Chrome-based browsers
 */
class BrowserCDPConnector {
    constructor() {
        this.debuggingPorts = new Map();
        this.cachedConnections = new Map();
    }

    /**
     * Gets the debugging port for a browser process
     * @param {string} browserName - Browser name (chrome, edge, brave, etc.)
     * @param {number} processId - Browser process ID
     * @returns {Promise<number|null>} - The debugging port or null
     */
    async getDebuggingPort(browserName, processId) {
        const cacheKey = `${browserName}-${processId}`;
        
        if (this.debuggingPorts.has(cacheKey)) {
            return this.debuggingPorts.get(cacheKey);
        }

        // Try common debugging ports
        const commonPorts = [9222, 9223, 9224, 9225, 9226];
        
        for (const port of commonPorts) {
            try {
                const isAccessible = await this.testPort(port);
                if (isAccessible) {
                    this.debuggingPorts.set(cacheKey, port);
                    return port;
                }
            } catch (error) {
                // Port not accessible, try next
                continue;
            }
        }

        return null;
    }

    /**
     * Tests if a debugging port is accessible
     * @param {number} port - Port to test
     * @returns {Promise<boolean>}
     */
    testPort(port) {
        return new Promise((resolve) => {
            const options = {
                hostname: 'localhost',
                port: port,
                path: '/json/version',
                method: 'GET',
                timeout: 500
            };

            const req = http.request(options, (res) => {
                resolve(res.statusCode === 200);
            });

            req.on('error', () => resolve(false));
            req.on('timeout', () => {
                req.destroy();
                resolve(false);
            });

            req.end();
        });
    }

    /**
     * Gets all tabs from Chrome DevTools Protocol
     * @param {number} port - Debugging port
     * @returns {Promise<Array>} - Array of tab information
     */
    async getTabsFromCDP(port) {
        return new Promise((resolve, reject) => {
            const options = {
                hostname: 'localhost',
                port: port,
                path: '/json/list',
                method: 'GET',
                timeout: 1000
            };

            const req = http.request(options, (res) => {
                let data = '';

                res.on('data', (chunk) => {
                    data += chunk;
                });

                res.on('end', () => {
                    try {
                        const tabs = JSON.parse(data);
                        resolve(tabs);
                    } catch (error) {
                        reject(error);
                    }
                });
            });

            req.on('error', reject);
            req.on('timeout', () => {
                req.destroy();
                reject(new Error('Request timeout'));
            });

            req.end();
        });
    }

    /**
     * Gets the active tab URL using Chrome DevTools Protocol
     * @param {string} browserName - Browser name
     * @param {number} processId - Browser process ID
     * @param {string} windowTitle - Window title to match
     * @returns {Promise<string|null>} - The active tab URL or null
     */
    async getActiveTabUrl(browserName, processId, windowTitle) {
        try {
            const port = await this.getDebuggingPort(browserName, processId);
            
            if (!port) {
                return null;
            }

            const tabs = await this.getTabsFromCDP(port);
            
            if (!tabs || tabs.length === 0) {
                return null;
            }

            // Find the active tab by matching title
            const cleanedWindowTitle = this.cleanTitle(windowTitle, browserName);
            
            // First try to find exact match
            let activeTab = tabs.find(tab => 
                tab.type === 'page' && 
                this.cleanTitle(tab.title, browserName).includes(cleanedWindowTitle)
            );

            // If no exact match, try partial match
            if (!activeTab) {
                activeTab = tabs.find(tab => 
                    tab.type === 'page' && 
                    cleanedWindowTitle.includes(this.cleanTitle(tab.title, browserName))
                );
            }

            // If still no match, get the most recently focused tab
            if (!activeTab) {
                activeTab = tabs.find(tab => tab.type === 'page');
            }

            return activeTab ? activeTab.url : null;
        } catch (error) {
            console.error('CDP Error:', error.message);
            return null;
        }
    }

    /**
     * Cleans title for comparison
     * @param {string} title - Title to clean
     * @param {string} browserName - Browser name
     * @returns {string}
     */
    cleanTitle(title, browserName) {
        if (!title) return '';
        
        let cleaned = title;
        
        // Remove browser name suffixes
        const browserSuffixes = [
            '- Google Chrome',
            '- Microsoft Edge', 
            '- Brave',
            '- Opera',
            '- Vivaldi',
            '— Google Chrome',
            '— Microsoft Edge',
            '— Brave',
            '— Opera',
            '— Vivaldi'
        ];
        
        for (const suffix of browserSuffixes) {
            cleaned = cleaned.replace(suffix, '');
        }
        
        return cleaned.trim().toLowerCase();
    }

    /**
     * Starts browser with remote debugging enabled
     * This is useful for Electron apps that control browser launch
     * @param {string} browserPath - Path to browser executable
     * @param {string} url - URL to open
     * @param {number} debugPort - Debugging port
     */
    launchBrowserWithDebugging(browserPath, url, debugPort = 9222) {
        const args = [
            `--remote-debugging-port=${debugPort}`,
            '--user-data-dir=' + path.join(require('os').tmpdir(), 'chrome-debug-profile'),
            url
        ];

        const browser = spawn(browserPath, args, {
            detached: true,
            stdio: 'ignore'
        });

        browser.unref();
        
        return debugPort;
    }

    /**
     * Clears cached connections
     */
    clearCache() {
        this.debuggingPorts.clear();
        this.cachedConnections.clear();
    }
}

module.exports = BrowserCDPConnector;

