'use strict';
const { exec } = require('child_process');
const { promisify } = require('util');
const execPromise = promisify(exec);
const fs = require('fs').promises;
const path = require('path');
const os = require('os');

/**
 * Linux-specific URL extraction
 * Provides high accuracy for Linux systems
 */
class LinuxUrlExtractor {
    constructor() {
        this.platform = process.platform;
    }

    /**
     * Gets URL from browser on Linux
     * @param {Object} windowInfo - Window information from active-win
     * @returns {Promise<string|null>}
     */
    async getUrlFromWindow(windowInfo) {
        if (this.platform !== 'linux') {
            return null;
        }

        try {
            const methods = [
                () => this.getUrlFromXdotool(windowInfo),
                () => this.getUrlFromProcfs(windowInfo),
                () => this.getUrlFromWindowTitle(windowInfo),
            ];

            for (const method of methods) {
                try {
                    const url = await method();
                    if (url && this.isValidUrl(url)) {
                        return url;
                    }
                } catch (error) {
                    continue;
                }
            }

            return null;
        } catch (error) {
            console.error('Linux URL extraction error:', error.message);
            return null;
        }
    }

    /**
     * Gets URL using xdotool and xprop on Linux
     * @param {Object} windowInfo
     * @returns {Promise<string|null>}
     */
    async getUrlFromXdotool(windowInfo) {
        try {
            // Get the window ID
            const { stdout: windowId } = await execPromise(
                `xdotool getactivewindow`,
                { timeout: 1000 }
            );

            if (!windowId || !windowId.trim()) {
                return null;
            }

            // Try to get URL from window properties
            try {
                const { stdout: windowProps } = await execPromise(
                    `xprop -id ${windowId.trim()} | grep -i "url\\|uri\\|location"`,
                    { timeout: 1000 }
                );

                if (windowProps) {
                    const urlMatch = windowProps.match(/(https?:\/\/[^\s"']+)/i);
                    if (urlMatch) {
                        return urlMatch[1];
                    }
                }
            } catch (error) {
                // Property not found, try next method
            }

            // Try to use xdotool to simulate Ctrl+L and Ctrl+C to get URL from address bar
            // This is more invasive but more accurate
            const url = await this.getUrlFromClipboard(windowInfo);
            if (url) {
                return url;
            }

            return null;
        } catch (error) {
            return null;
        }
    }

    /**
     * Gets URL by reading browser process memory (requires permissions)
     * @param {Object} windowInfo
     * @returns {Promise<string|null>}
     */
    async getUrlFromProcfs(windowInfo) {
        try {
            const processId = windowInfo.owner?.processId;
            if (!processId) {
                return null;
            }

            // Try to read from process environment variables (some browsers store URL here)
            try {
                const environPath = `/proc/${processId}/environ`;
                const environData = await fs.readFile(environPath, 'utf8');
                const urlMatch = environData.match(/(https?:\/\/[^\0\s]+)/i);
                if (urlMatch) {
                    return urlMatch[1];
                }
            } catch (error) {
                // Permission denied or not found
            }

            // Try to read from process cmdline
            try {
                const cmdlinePath = `/proc/${processId}/cmdline`;
                const cmdlineData = await fs.readFile(cmdlinePath, 'utf8');
                const urlMatch = cmdlineData.match(/(https?:\/\/[^\0\s]+)/i);
                if (urlMatch) {
                    return urlMatch[1];
                }
            } catch (error) {
                // Permission denied or not found
            }

            return null;
        } catch (error) {
            return null;
        }
    }

    /**
     * Gets URL from clipboard by simulating Ctrl+L, Ctrl+C (X11 only)
     * Note: This is invasive and should be used carefully
     * @param {Object} windowInfo
     * @returns {Promise<string|null>}
     */
    async getUrlFromClipboard(windowInfo) {
        try {
            // Save current clipboard
            let originalClipboard = '';
            try {
                const { stdout } = await execPromise('xclip -selection clipboard -o', { timeout: 500 });
                originalClipboard = stdout;
            } catch (error) {
                // xclip not available or clipboard empty
            }

            // Simulate Ctrl+L (focus address bar) and Ctrl+C (copy)
            await execPromise(`xdotool key --clearmodifiers ctrl+l`, { timeout: 500 });
            await new Promise(resolve => setTimeout(resolve, 100));
            await execPromise(`xdotool key --clearmodifiers ctrl+c`, { timeout: 500 });
            await new Promise(resolve => setTimeout(resolve, 100));

            // Get clipboard content
            const { stdout: clipboardContent } = await execPromise(
                'xclip -selection clipboard -o',
                { timeout: 500 }
            );

            // Restore original clipboard
            if (originalClipboard) {
                await execPromise(`echo "${originalClipboard.replace(/"/g, '\\"')}" | xclip -selection clipboard`, { timeout: 500 });
            }

            // Restore focus to original window
            await execPromise(`xdotool key --clearmodifiers Escape`, { timeout: 500 });

            const url = clipboardContent.trim();
            return this.isValidUrl(url) ? url : null;
        } catch (error) {
            return null;
        }
    }

    /**
     * Extracts URL from window title
     * @param {Object} windowInfo
     * @returns {Promise<string|null>}
     */
    async getUrlFromWindowTitle(windowInfo) {
        const title = windowInfo.title || '';
        
        const urlPatterns = [
            /(https?:\/\/[^\s]+)/i,
            /([a-z0-9-]+\.[a-z]{2,}(?:\.[a-z]{2,})?)/i
        ];

        for (const pattern of urlPatterns) {
            const match = title.match(pattern);
            if (match) {
                let url = match[1];
                if (!url.startsWith('http')) {
                    url = 'https://' + url;
                }
                if (this.isValidUrl(url)) {
                    return url;
                }
            }
        }

        return null;
    }

    /**
     * Gets URL for Chrome-based browsers on Linux using lsof
     * @param {Object} windowInfo
     * @returns {Promise<string|null>}
     */
    async getChromeUrlLsof(windowInfo) {
        try {
            const processId = windowInfo.owner?.processId;
            if (!processId) {
                return null;
            }

            // Use lsof to find open sockets/files that might contain URL info
            const { stdout } = await execPromise(
                `lsof -p ${processId} -a -i TCP | grep ESTABLISHED`,
                { timeout: 1000 }
            );

            // This gives us network connections, not URLs directly
            // But we can use it to validate browser activity
            return null;
        } catch (error) {
            return null;
        }
    }

    /**
     * Validates if a string is a valid URL
     * @param {string} urlString
     * @returns {boolean}
     */
    isValidUrl(urlString) {
        if (!urlString || typeof urlString !== 'string') {
            return false;
        }

        if (urlString.length < 4 || urlString.length > 2048) {
            return false;
        }

        try {
            const url = new URL(urlString.startsWith('http') ? urlString : 'https://' + urlString);
            return url.protocol === 'http:' || url.protocol === 'https:';
        } catch {
            const domainPattern = /^([a-z0-9-]+\.)+[a-z]{2,}$/i;
            return domainPattern.test(urlString);
        }
    }

    /**
     * Checks if required tools are available
     * @returns {Promise<Object>}
     */
    async checkAvailableTools() {
        const tools = ['xdotool', 'xprop', 'xclip'];
        const availability = {};

        for (const tool of tools) {
            try {
                await execPromise(`which ${tool}`, { timeout: 500 });
                availability[tool] = true;
            } catch (error) {
                availability[tool] = false;
            }
        }

        return availability;
    }
}

module.exports = LinuxUrlExtractor;

