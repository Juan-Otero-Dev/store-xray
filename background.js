// The lens runs only on the tab you click it on, so the extension never needs access to every site you visit.
chrome.action.onClicked.addListener(async (tab) => {
  const target = { tabId: tab.id };
  await chrome.scripting.insertCSS({ target, files: ["lens.css"] });
  await chrome.scripting.executeScript({ target, files: ["checks.js", "content.js"] });
});
