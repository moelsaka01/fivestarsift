// FiveStarSift background service worker. Its only job: allow the content
// script to use chrome.storage.session (in memory, cleared when Chrome closes)
// to remember that you pressed "Hide". No network, no other storage.
const allowContentScript = () => chrome.storage.session.setAccessLevel({ accessLevel: 'TRUSTED_AND_UNTRUSTED_CONTEXTS' });

allowContentScript();
chrome.runtime.onStartup.addListener(allowContentScript);
chrome.runtime.onInstalled.addListener(allowContentScript);
