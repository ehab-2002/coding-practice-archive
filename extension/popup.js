const tokenInput = document.getElementById("token");
const status = document.getElementById("status");
chrome.storage.local.get(["token"], data => tokenInput.value = data.token || "");
document.getElementById("saveToken").addEventListener("click", async () => {
  await chrome.storage.local.set({token: tokenInput.value.trim()});
  status.textContent = "Token saved in this browser.";
});
document.getElementById("capture").addEventListener("click", async () => {
  const [tab] = await chrome.tabs.query({active:true, currentWindow:true});
  if (!tab?.id) { status.textContent = "No active tab."; return; }
  try {
    const response = await chrome.tabs.sendMessage(tab.id, {type:"CAPTURE_NOW"});
    status.textContent = response?.ok ? "Capture requested. Check the page notification." : "Could not capture.";
  } catch (e) {
    status.textContent = "This page is not supported or needs a refresh after installing the extension.";
  }
});
