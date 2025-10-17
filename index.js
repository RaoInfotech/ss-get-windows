const GetActiveWindow = require("./src/get-active-window");
const BrowserHistory = require("./src/get-browser-url");
const FileOperation = require("./src/file-operation");
const GetSuperseeWindowWithActiveWin = require("./src/get-suersee-windows");

class GetSuperseeWindow {
    fileOperation = new FileOperation();
    getActiveWindow = new GetActiveWindow();
    getSuperseeWin = new GetSuperseeWindowWithActiveWin();

    constructor() { }

    setBrowsersList(browserLists) {
        return this.fileOperation.saveBrowserList(browserLists);
    }

    getBrowserList() {
        try {
            return this.fileOperation.readBrowserList();
        } catch (error) {
            console.error("Error reading browser list:", error.message);
            return []; // Return empty array if there is an error
        }
    }

    async getActiveWindowWithUrl() {
        try {
            const browserList = this.getBrowserList();
            const currentApplication = await this.getActiveWindow.getActiveWindows();

            if (!currentApplication) {
                console.log("No active window found.");
                return;
            }

            const currentApp = await this.getSuperseeWin.activeWindow(currentApplication, browserList);

            if (currentApp) {                
                return currentApp;
            }
            
            return { ...currentApplication, isBrowser: false }; // Mark as non-browser
        } catch (error) {
            console.error("Error retrieving active window or URL:", error.message);
        }
    }

    /**
     * Tests all URL detection methods and returns results
     * Useful for debugging and validating accuracy
     * @returns {Promise<Object>}
     */
    async testUrlDetection() {
        try {
            const browserList = this.getBrowserList();
            const currentApplication = await this.getActiveWindow.getActiveWindows();

            if (!currentApplication || !currentApplication.owner) {
                return { error: "No active window found" };
            }

            const applicationName = currentApplication.owner.name.toLowerCase();
            const browser = browserList?.find(browser => 
                browser.title.toLowerCase().includes(applicationName) || 
                applicationName.toLowerCase().includes(browser.title.toLowerCase())
            );

            if (!browser) {
                return { 
                    error: "Not a browser",
                    window: currentApplication
                };
            }

            // Test all methods
            const testResults = await this.getSuperseeWin.accurateDetector.testAllMethods(
                currentApplication, 
                browser.title
            );

            return {
                window: {
                    title: currentApplication.title,
                    owner: currentApplication.owner.name,
                    processId: currentApplication.owner.processId
                },
                browser: browser.title,
                detectionResults: testResults,
                recommendation: this.getRecommendation(testResults)
            };
        } catch (error) {
            console.error("Error testing URL detection:", error.message);
            return { error: error.message };
        }
    }

    /**
     * Gets system capabilities for URL detection
     * @returns {Promise<Object>}
     */
    async getCapabilities() {
        return await this.getSuperseeWin.accurateDetector.getCapabilities();
    }

    /**
     * Provides recommendation based on test results
     * @private
     */
    getRecommendation(testResults) {
        if (testResults.cdp) {
            return "CDP available - Excellent accuracy (100%)";
        }
        if (testResults.nativeApi) {
            return "Native API available - Very good accuracy (95%)";
        }
        if (testResults.titleExtraction) {
            return "Title extraction available - Good accuracy (85%)";
        }
        if (testResults.historyMatching) {
            return "History matching available - Fair accuracy (70%)";
        }
        return "Only domain extraction available - Limited accuracy (50%)";
    }

    /**
     * Clears all detection caches
     */
    clearCache() {
        this.getSuperseeWin.accurateDetector.clearCache();
    }
}
module.exports = GetSuperseeWindow;
