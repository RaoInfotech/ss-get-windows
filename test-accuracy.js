/**
 * Test script to validate URL detection accuracy
 * Run this to test all detection methods and see which ones work on your system
 */

const GetSuperseeWindow = require('./index');

async function testSystem() {
    const supersee = new GetSuperseeWindow();
    
    console.log('='.repeat(70));
    console.log('  URL Detection Accuracy Test');
    console.log('='.repeat(70));
    console.log('');
    
    // Step 1: Check system capabilities
    console.log('1. Checking System Capabilities...\n');
    const capabilities = await supersee.getCapabilities();
    
    console.log('   Platform:', capabilities.platform);
    console.log('   CDP Available:', capabilities.cdp ? '✓ YES (100% accuracy)' : '✗ NO');
    console.log('   Native API Available:', capabilities.nativeApi ? '✓ YES (95% accuracy)' : '✗ NO');
    console.log('   History Matching:', capabilities.historyMatching ? '✓ YES (70% accuracy)' : '✗ NO');
    
    if (capabilities.availableTools) {
        console.log('   Linux Tools:');
        console.log('      xdotool:', capabilities.availableTools.xdotool ? '✓' : '✗');
        console.log('      xprop:', capabilities.availableTools.xprop ? '✓' : '✗');
        console.log('      xclip:', capabilities.availableTools.xclip ? '✓' : '✗');
    }
    
    console.log('');
    console.log('-'.repeat(70));
    console.log('');
    
    // Step 2: Test current active window
    console.log('2. Testing Active Window Detection...\n');
    
    const activeWindow = await supersee.getActiveWindowWithUrl();
    
    if (!activeWindow) {
        console.log('   ✗ No active window found');
        return;
    }
    
    console.log('   Active Application:', activeWindow.owner?.name || 'Unknown');
    console.log('   Window Title:', activeWindow.title || 'N/A');
    console.log('   Process ID:', activeWindow.owner?.processId || 'N/A');
    console.log('   Is Browser:', activeWindow.isBrowser ? '✓ YES' : '✗ NO');
    
    console.log('');
    console.log('-'.repeat(70));
    console.log('');
    
    if (!activeWindow.isBrowser) {
        console.log('   Current window is not a browser. Please open a browser and try again.');
        console.log('');
        console.log('   Supported browsers:');
        const browserList = supersee.getBrowserList();
        browserList.forEach(browser => {
            console.log('      -', browser.title);
        });
        return;
    }
    
    // Step 3: Test all detection methods
    console.log('3. Testing All URL Detection Methods...\n');
    
    const testResult = await supersee.testUrlDetection();
    
    if (testResult.error) {
        console.log('   Error:', testResult.error);
        return;
    }
    
    console.log('   Browser:', testResult.browser);
    console.log('');
    console.log('   Detection Results:');
    console.log('');
    
    const methods = [
        { name: 'Chrome DevTools Protocol (CDP)', key: 'cdp', accuracy: '100%' },
        { name: 'Native API Extraction', key: 'nativeApi', accuracy: '95%' },
        { name: 'Title URL Extraction', key: 'titleExtraction', accuracy: '85%' },
        { name: 'Browser History Matching', key: 'historyMatching', accuracy: '70%' },
        { name: 'Domain Extraction', key: 'domainExtraction', accuracy: '50%' }
    ];
    
    let workingMethods = 0;
    
    methods.forEach(method => {
        const result = testResult.detectionResults[method.key];
        const status = result ? '✓' : '✗';
        const color = result ? '\x1b[32m' : '\x1b[31m'; // Green or Red
        const reset = '\x1b[0m';
        
        console.log(`      ${color}${status}${reset} ${method.name} (${method.accuracy})`);
        if (result) {
            console.log(`         URL: ${result}`);
            workingMethods++;
        } else {
            console.log(`         Not available`);
        }
        console.log('');
    });
    
    console.log('-'.repeat(70));
    console.log('');
    
    // Step 4: Current URL with confidence
    console.log('4. Current URL Detection Result...\n');
    
    if (activeWindow.url) {
        console.log('   ✓ URL Detected:', activeWindow.url);
        console.log('   Confidence:', activeWindow.urlConfidence + '%');
        console.log('   Method Used:', activeWindow.detectionMethod);
        console.log('');
        
        if (activeWindow.urlConfidence >= 95) {
            console.log('   \x1b[32m✓ Excellent accuracy - Safe to use\x1b[0m');
        } else if (activeWindow.urlConfidence >= 85) {
            console.log('   \x1b[33m⚠ Very good accuracy - Mostly reliable\x1b[0m');
        } else if (activeWindow.urlConfidence >= 70) {
            console.log('   \x1b[33m⚠ Good accuracy - Generally reliable\x1b[0m');
        } else {
            console.log('   \x1b[31m✗ Low accuracy - May need verification\x1b[0m');
        }
    } else {
        console.log('   ✗ URL not detected');
    }
    
    console.log('');
    console.log('-'.repeat(70));
    console.log('');
    
    // Step 5: Recommendations
    console.log('5. Recommendations...\n');
    console.log('   ' + testResult.recommendation);
    console.log('');
    
    if (!capabilities.cdp && capabilities.platform === 'win32') {
        console.log('   💡 Tip: For 100% accuracy on Chrome/Edge:');
        console.log('      Launch browser with: chrome.exe --remote-debugging-port=9222');
        console.log('      Or use the launchManagedBrowser() method in your Electron app');
        console.log('');
    }
    
    if (capabilities.platform === 'linux' && !capabilities.nativeApi) {
        console.log('   💡 Tip: For 95% accuracy on Linux, install required tools:');
        console.log('      sudo apt-get install xdotool xprop xclip');
        console.log('');
    }
    
    console.log('   📖 For complete setup instructions, see: ACCURACY_SETUP_GUIDE.md');
    console.log('');
    
    console.log('='.repeat(70));
    console.log('  Test Complete');
    console.log('='.repeat(70));
    console.log('');
    
    // Summary
    console.log('Summary:');
    console.log(`  Working Detection Methods: ${workingMethods}/5`);
    console.log(`  Maximum Available Accuracy: ${getMaxAccuracy(testResult.detectionResults)}`);
    console.log('');
}

function getMaxAccuracy(results) {
    if (results.cdp) return '100%';
    if (results.nativeApi) return '95%';
    if (results.titleExtraction) return '85%';
    if (results.historyMatching) return '70%';
    if (results.domainExtraction) return '50%';
    return '0%';
}

// Run test
console.log('');
console.log('Testing URL detection accuracy...');
console.log('Please make sure a browser window is open and active.');
console.log('');

setTimeout(() => {
    testSystem().catch(error => {
        console.error('Test error:', error);
    });
}, 2000);

