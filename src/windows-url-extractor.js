'use strict';
const { exec, execSync } = require('child_process');
const { promisify } = require('util');
const execPromise = promisify(exec);

/**
 * Windows-specific URL extraction using native Windows APIs
 * Provides high accuracy for Windows systems
 */
class WindowsUrlExtractor {
    constructor() {
        this.platform = process.platform;
    }

    /**
     * Gets URL from browser using Windows UI Automation
     * @param {Object} windowInfo - Window information from active-win
     * @returns {Promise<string|null>}
     */
    async getUrlFromWindow(windowInfo) {
        if (this.platform !== 'win32') {
            return null;
        }

        try {
            // Try multiple methods in order of reliability
            const methods = [
                () => this.getUrlFromAddressBar(windowInfo),
                () => this.getUrlFromAccessibility(windowInfo),
                () => this.getUrlFromWindowTitle(windowInfo),
            ];

            for (const method of methods) {
                try {
                    const url = await method();
                    if (url && this.isValidUrl(url)) {
                        return url;
                    }
                } catch (error) {
                    // Try next method
                    continue;
                }
            }

            return null;
        } catch (error) {
            console.error('Windows URL extraction error:', error.message);
            return null;
        }
    }

    /**
     * Extracts URL from browser address bar using PowerShell UI Automation
     * @param {Object} windowInfo
     * @returns {Promise<string|null>}
     */
    async getUrlFromAddressBar(windowInfo) {
        try {
            // PowerShell script to get URL from address bar using UI Automation
            const psScript = `
Add-Type -AssemblyName UIAutomationClient
Add-Type -AssemblyName UIAutomationTypes

$processId = ${windowInfo.owner?.processId || 0}
if ($processId -eq 0) { exit 1 }

try {
    $automation = [System.Windows.Automation.AutomationElement]::RootElement
    $condition = New-Object System.Windows.Automation.PropertyCondition([System.Windows.Automation.AutomationElement]::ProcessIdProperty, $processId)
    $window = $automation.FindFirst([System.Windows.Automation.TreeScope]::Children, $condition)
    
    if ($window -eq $null) { exit 1 }
    
    # Look for address bar/edit control
    $editCondition = New-Object System.Windows.Automation.PropertyCondition([System.Windows.Automation.AutomationElement]::ControlTypeProperty, [System.Windows.Automation.ControlType]::Edit)
    $addressBar = $window.FindFirst([System.Windows.Automation.TreeScope]::Descendants, $editCondition)
    
    if ($addressBar -ne $null) {
        $pattern = $addressBar.GetCurrentPattern([System.Windows.Automation.ValuePattern]::Pattern)
        if ($pattern -ne $null) {
            Write-Output $pattern.Current.Value
            exit 0
        }
    }
} catch {
    exit 1
}
exit 1
            `.trim();

            const { stdout } = await execPromise(`powershell -NoProfile -Command "${psScript.replace(/"/g, '\\"')}"`, {
                timeout: 2000,
                windowsHide: true
            });

            const url = stdout.trim();
            return this.isValidUrl(url) ? url : null;
        } catch (error) {
            return null;
        }
    }

    /**
     * Gets URL using Windows Accessibility API
     * @param {Object} windowInfo
     * @returns {Promise<string|null>}
     */
    async getUrlFromAccessibility(windowInfo) {
        try {
            // Alternative PowerShell approach using MSAA
            const psScript = `
$processId = ${windowInfo.owner?.processId || 0}
if ($processId -eq 0) { exit 1 }

$process = Get-Process -Id $processId -ErrorAction SilentlyContinue
if ($process -eq $null) { exit 1 }

# Try to get window handle and extract URL
$windowTitle = "${(windowInfo.title || '').replace(/"/g, '\\"')}"

# For Chrome-based browsers, check for window text
Add-Type @"
    using System;
    using System.Runtime.InteropServices;
    using System.Text;
    public class Win32 {
        [DllImport("user32.dll")]
        public static extern IntPtr FindWindow(string lpClassName, string lpWindowName);
        
        [DllImport("user32.dll")]
        public static extern IntPtr FindWindowEx(IntPtr hwndParent, IntPtr hwndChildAfter, string lpszClass, string lpszWindow);
        
        [DllImport("user32.dll")]
        public static extern int GetWindowText(IntPtr hWnd, StringBuilder text, int count);
        
        [DllImport("user32.dll")]
        public static extern int SendMessage(IntPtr hWnd, int msg, int wParam, StringBuilder lParam);
    }
"@

$hwnd = [Win32]::FindWindow($null, $windowTitle)
if ($hwnd -eq [IntPtr]::Zero) { exit 1 }

# Look for address bar (Edit control)
$WM_GETTEXT = 0x000D
$editHwnd = [Win32]::FindWindowEx($hwnd, [IntPtr]::Zero, "Edit", $null)

if ($editHwnd -ne [IntPtr]::Zero) {
    $sb = New-Object System.Text.StringBuilder(2048)
    $result = [Win32]::SendMessage($editHwnd, $WM_GETTEXT, $sb.Capacity, $sb)
    if ($result -gt 0) {
        Write-Output $sb.ToString()
        exit 0
    }
}

exit 1
            `.trim();

            const { stdout } = await execPromise(`powershell -NoProfile -Command "${psScript.replace(/"/g, '\\"')}"`, {
                timeout: 2000,
                windowsHide: true
            });

            const url = stdout.trim();
            return this.isValidUrl(url) ? url : null;
        } catch (error) {
            return null;
        }
    }

    /**
     * Extracts URL from window title (fallback method)
     * @param {Object} windowInfo
     * @returns {Promise<string|null>}
     */
    async getUrlFromWindowTitle(windowInfo) {
        const title = windowInfo.title || '';
        
        // Try to extract URL from title
        const urlPatterns = [
            // Full URL in title
            /(https?:\/\/[^\s]+)/i,
            // Domain in title
            /([a-z0-9-]+\.[a-z]{2,}(?:\.[a-z]{2,})?)/i
        ];

        for (const pattern of urlPatterns) {
            const match = title.match(pattern);
            if (match) {
                let url = match[1];
                // Ensure it has protocol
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
     * Validates if a string is a valid URL
     * @param {string} urlString
     * @returns {boolean}
     */
    isValidUrl(urlString) {
        if (!urlString || typeof urlString !== 'string') {
            return false;
        }

        // Remove common non-URL text
        if (urlString.length < 4 || urlString.length > 2048) {
            return false;
        }

        try {
            const url = new URL(urlString.startsWith('http') ? urlString : 'https://' + urlString);
            return url.protocol === 'http:' || url.protocol === 'https:';
        } catch {
            // Check if it's at least a valid domain
            const domainPattern = /^([a-z0-9-]+\.)+[a-z]{2,}$/i;
            return domainPattern.test(urlString);
        }
    }

    /**
     * Gets URL for Chrome-based browsers specifically
     * @param {Object} windowInfo
     * @returns {Promise<string|null>}
     */
    async getChromeUrl(windowInfo) {
        try {
            const psScript = `
$processId = ${windowInfo.owner?.processId || 0}
if ($processId -eq 0) { exit 1 }

Add-Type @"
    using System;
    using System.Runtime.InteropServices;
    using System.Text;
    public class ChromeUrl {
        [DllImport("user32.dll")]
        public static extern IntPtr GetForegroundWindow();
        
        [DllImport("user32.dll", SetLastError = true)]
        public static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint lpdwProcessId);
        
        [DllImport("user32.dll")]
        public static extern IntPtr FindWindowEx(IntPtr parentHandle, IntPtr childAfter, string className, string windowTitle);
        
        [DllImport("user32.dll", CharSet = CharSet.Auto)]
        public static extern IntPtr SendMessage(IntPtr hWnd, uint Msg, IntPtr wParam, StringBuilder lParam);
    }
"@

$hwnd = [ChromeUrl]::GetForegroundWindow()
$windowPid = 0
[ChromeUrl]::GetWindowThreadProcessId($hwnd, [ref]$windowPid)

if ($windowPid -ne $processId) { exit 1 }

# Chrome address bar class names
$classNames = @("Chrome_OmniboxView", "Edit", "Chrome_WidgetWin_1")

foreach ($className in $classNames) {
    $editHwnd = [ChromeUrl]::FindWindowEx($hwnd, [IntPtr]::Zero, $className, $null)
    if ($editHwnd -ne [IntPtr]::Zero) {
        $WM_GETTEXT = 0x000D
        $sb = New-Object System.Text.StringBuilder(2048)
        $result = [ChromeUrl]::SendMessage($editHwnd, $WM_GETTEXT, $sb.Capacity, $sb)
        if ($result -ne [IntPtr]::Zero) {
            $text = $sb.ToString()
            if ($text.Length -gt 0) {
                Write-Output $text
                exit 0
            }
        }
    }
}

exit 1
            `.trim();

            const { stdout } = await execPromise(`powershell -NoProfile -Command "${psScript.replace(/"/g, '\\"')}"`, {
                timeout: 1500,
                windowsHide: true
            });

            const url = stdout.trim();
            return this.isValidUrl(url) ? url : null;
        } catch (error) {
            return null;
        }
    }
}

module.exports = WindowsUrlExtractor;

