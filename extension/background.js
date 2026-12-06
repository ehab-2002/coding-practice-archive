const API = "http://127.0.0.1:8765";

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type !== "SAVE_SOLUTION") return;
  (async () => {
    try {
      const {token} = await chrome.storage.local.get(["token"]);
      const response = await fetch(`${API}/solutions`, {
        method: "POST",
        headers: {"Content-Type":"application/json", "X-Tracker-Token": token || ""},
        body: JSON.stringify(message.payload)
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || `HTTP ${response.status}`);
      sendResponse({ok:true, path:data.path});
    } catch (error) {
      sendResponse({ok:false, error:error.message});
    }
  })();
  return true;
});
