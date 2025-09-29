// ==UserScript==
// @name         Rapidgator Link Collector (.html only)
// @namespace    http://tampermonkey.net/
// @version      1.1
// @description  Collect Rapidgator.net links ending with .html from multiple tabs
// @author       You
// @match        *://*/*
// @grant        GM_setValue
// @grant        GM_getValue
// @grant        GM_listValues
// @grant        GM_deleteValue
// @grant        GM_notification
// @grant        GM_registerMenuCommand
// @grant        GM_setClipboard
// @connect      rapidgator.net
// ==/UserScript==

(function() {
    'use strict';

    // Initialize storage if not exists
    if (GM_getValue('rapidgatorLinks') === undefined) {
        GM_setValue('rapidgatorLinks', []);
    }

    // Register menu commands
    GM_registerMenuCommand('Show Collected Links', showLinks);
    GM_registerMenuCommand('Clear All Links', clearLinks);
    GM_registerMenuCommand('Copy Links to Clipboard', copyLinksToClipboard);

    // Function to check if current page has rapidgator links ending with .html
    function scanForRapidgatorLinks() {
        const links = document.querySelectorAll('a[href*="rapidgator.net"]');
        const rapidgatorLinks = [];
        
        links.forEach(link => {
            const href = link.href;
            // Check if it's a rapidgator link AND ends with .html
            if ((href.includes('rapidgator.net/file/') || href.includes('rapidgator.net/article/')) && href.endsWith('.html')) {
                rapidgatorLinks.push({
                    url: href,
                    title: link.textContent.trim() || document.title,
                    domain: window.location.hostname,
                    timestamp: new Date().toISOString()
                });
            }
        });

        // Also check for rapidgator links in page text that end with .html
        const pageText = document.body.innerText;
        const urlRegex = /https?:\/\/rapidgator\.net\/(file|article)\/[a-zA-Z0-9\/\-_]+\.html/g;
        const textLinks = pageText.match(urlRegex);
        
        if (textLinks) {
            textLinks.forEach(url => {
                // Ensure the URL is properly formatted
                const fullUrl = url.startsWith('http') ? url : `https://${url}`;
                rapidgatorLinks.push({
                    url: fullUrl,
                    title: 'Found in page text',
                    domain: window.location.hostname,
                    timestamp: new Date().toISOString()
                });
            });
        }

        return rapidgatorLinks;
    }

    // Function to save links to storage
    function saveLinks(newLinks) {
        if (newLinks.length === 0) return;

        const existingLinks = GM_getValue('rapidgatorLinks', []);
        const existingUrls = new Set(existingLinks.map(link => link.url));
        
        let addedCount = 0;
        newLinks.forEach(link => {
            if (!existingUrls.has(link.url)) {
                existingLinks.push(link);
                existingUrls.add(link.url);
                addedCount++;
            }
        });

        if (addedCount > 0) {
            GM_setValue('rapidgatorLinks', existingLinks);
            showNotification(`Added ${addedCount} new Rapidgator link(s)`);
        }
    }

    // Function to show notification
    function showNotification(message) {
        GM_notification({
            text: message,
            title: 'Rapidgator Link Collector',
            timeout: 3000
        });
    }

    // Function to display collected links
    function showLinks() {
        const links = GM_getValue('rapidgatorLinks', []);
        
        if (links.length === 0) {
            alert('No Rapidgator links collected yet.');
            return;
        }

        const win = window.open('', 'Rapidgator Links', 'width=800,height=600,resizable=yes');
        win.document.write(`
            <html>
                <head>
                    <title>Collected Rapidgator Links (.html only)</title>
                    <style>
                        body { font-family: Arial, sans-serif; margin: 20px; }
                        .link-item { margin: 10px 0; padding: 10px; border: 1px solid #ddd; border-radius: 5px; }
                        .link-url { color: #0066cc; text-decoration: none; word-break: break-all; }
                        .link-meta { font-size: 12px; color: #666; margin-top: 5px; }
                        .controls { margin: 20px 0; }
                        button { margin-right: 10px; padding: 5px 10px; }
                        .count { color: #666; font-size: 14px; margin-left: 10px; }
                    </style>
                </head>
                <body>
                    <h1>Collected Rapidgator Links <span class="count">(${links.length} .html links)</span></h1>
                    <div class="controls">
                        <button onclick="copyAllLinks()">Copy All Links</button>
                        <button onclick="clearAllLinks()">Clear All Links</button>
                        <button onclick="window.close()">Close</button>
                    </div>
                    <div id="linksList">
        `);

        links.forEach((link, index) => {
            win.document.write(`
                <div class="link-item">
                    <div><a href="${link.url}" target="_blank" class="link-url">${link.url}</a></div>
                    <div class="link-meta">
                        Title: ${link.title} | 
                        Domain: ${link.domain} | 
                        Found: ${new Date(link.timestamp).toLocaleString()}
                    </div>
                </div>
            `);
        });

        win.document.write(`
                    </div>
                    <script>
                        function copyAllLinks() {
                            const links = ${JSON.stringify(links.map(link => link.url))};
                            navigator.clipboard.writeText(links.join('\\n'));
                            alert('Copied ' + links.length + ' links to clipboard!');
                        }
                        
                        function clearAllLinks() {
                            if (confirm('Are you sure you want to clear all collected links?')) {
                                if (window.opener) {
                                    window.opener.postMessage('clearRapidgatorLinks', '*');
                                }
                                window.close();
                            }
                        }
                    </script>
                </body>
            </html>
        `);
        win.document.close();
    }

    // Function to clear all links
    function clearLinks() {
        if (confirm('Are you sure you want to clear all collected Rapidgator links?')) {
            GM_setValue('rapidgatorLinks', []);
            showNotification('All links cleared');
        }
    }

    // Function to copy links to clipboard
    function copyLinksToClipboard() {
        const links = GM_getValue('rapidgatorLinks', []);
        if (links.length === 0) {
            alert('No links to copy!');
            return;
        }
        
        const linkText = links.map(link => link.url).join('\n');
        GM_setClipboard(linkText);
        showNotification(`Copied ${links.length} links to clipboard`);
    }

    // Listen for messages from the links window
    window.addEventListener('message', function(event) {
        if (event.data === 'clearRapidgatorLinks') {
            clearLinks();
        }
    });

    // Main scanning function
    function main() {
        const rapidgatorLinks = scanForRapidgatorLinks();
        saveLinks(rapidgatorLinks);
    }

    // Run the scanner when the page loads
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', main);
    } else {
        main();
    }

    // Also scan when the page is fully loaded (in case of dynamic content)
    window.addEventListener('load', main);

    // Optional: Scan periodically for dynamically loaded content
    setInterval(main, 10000); // Scan every 10 seconds

})();
