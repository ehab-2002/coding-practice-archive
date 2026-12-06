(() => {
  if (window.__codingPracticeAutoSyncLoaded) return;
  window.__codingPracticeAutoSyncLoaded = true;

  const host = location.hostname.toLowerCase();
  const platformMap = [
    ["leetcode.com", "LeetCode"],
    ["hackerrank.com", "HackerRank"],
    ["datalemur.com", "DataLemur"],
    ["stratascratch.com", "StrataScratch"],
    ["datadriven.io", "DataDriven"],
    ["ldeff.io", "LDeff"],
    ["querycrack.com", "QueryCrack"],
    ["codewars.com", "Codewars"],
    ["codeforces.com", "Codeforces"],
    ["geeksforgeeks.org", "GeeksforGeeks"]
  ];
  const platform = (platformMap.find(([domain]) => host === domain || host.endsWith("." + domain)) || [null, "Other"])[1];

  function getTitle() {
    const candidates = [
      document.querySelector('[data-cy="question-title"]'),
      document.querySelector('[class*="challenge-name"]'),
      document.querySelector('h1'),
      document.querySelector('title')
    ];
    for (const el of candidates) {
      const t = el?.innerText?.trim() || el?.textContent?.trim();
      if (t && t.length < 180) return t;
    }
    return "Untitled Problem";
  }

  function getDifficulty() {
    const text = document.body.innerText.slice(0, 12000);
    const match = text.match(/\b(Easy|Medium|Hard)\b/);
    return match ? match[1] : "Unknown";
  }

  function getLanguage() {
    const text = document.body.innerText.slice(0, 8000);
    const options = ["Python", "Python3", "MySQL", "PostgreSQL", "MS SQL Server", "Java", "C++", "JavaScript", "Scala", "Pandas"];
    for (const lang of options) if (text.includes(lang)) return lang;
    return "Unknown";
  }

  function getEditorCode() {
    // Monaco (LeetCode, many coding sites)
    const monaco = [...document.querySelectorAll(".monaco-editor .view-lines")];
    if (monaco.length) {
      const lines = monaco.map(el => [...el.querySelectorAll(".view-line")].map(x => x.innerText).join("\n"));
      const best = lines.sort((a,b) => b.length - a.length)[0];
      if (best.trim()) return best;
    }
    // CodeMirror
    const cm = [...document.querySelectorAll(".CodeMirror")];
    for (const el of cm) {
      const code = el.CodeMirror?.getValue?.() || el.querySelector(".CodeMirror-code")?.innerText;
      if (code?.trim()) return code;
    }
    // Textareas and accessible editor inputs
    const textareas = [...document.querySelectorAll("textarea")].filter(el => {
      const r = el.getBoundingClientRect();
      return r.width > 100 && r.height > 40;
    });
    textareas.sort((a,b) => (b.value?.length || 0) - (a.value?.length || 0));
    if (textareas[0]?.value?.trim()) return textareas[0].value;
    // Some editors expose text in contenteditable
    const editable = [...document.querySelectorAll('[contenteditable="true"]')];
    editable.sort((a,b) => (b.innerText?.length || 0) - (a.innerText?.length || 0));
    if (editable[0]?.innerText?.trim()) return editable[0].innerText;
    return "";
  }

  function acceptedVisible() {
    const text = document.body.innerText.slice(0, 20000);
    return /Accepted|All test cases passed|Correct Answer|You passed all test cases|Congratulations.*passed/i.test(text);
  }

  let lastSignature = "";
  let debounce;
  async function capture(reason) {
    const code = getEditorCode();
    if (!code || code.trim().length < 2) return;
    const payload = {
      platform,
      title: getTitle(),
      url: location.href,
      difficulty: getDifficulty(),
      language: getLanguage(),
      code,
      capture_reason: reason,
      captured_at: new Date().toISOString()
    };
    const signature = `${payload.url}|${payload.title}|${code}`;
    if (signature === lastSignature) return;
    lastSignature = signature;
    try {
      const response = await chrome.runtime.sendMessage({type: "SAVE_SOLUTION", payload});
      if (response?.ok) showToast("Solution saved to local tracker");
      else showToast(response?.error || "Could not save solution");
    } catch (e) {
      showToast("AutoSync is not connected. Start the local backend.");
    }
  }

  function showToast(message) {
    let el = document.getElementById("__coding_practice_toast");
    if (!el) {
      el = document.createElement("div");
      el.id = "__coding_practice_toast";
      Object.assign(el.style, {
        position:"fixed", bottom:"18px", right:"18px", zIndex:"2147483647",
        background:"#202124", color:"white", padding:"10px 14px",
        borderRadius:"8px", font:"13px Arial", boxShadow:"0 2px 12px #0006"
      });
      document.documentElement.appendChild(el);
    }
    el.textContent = "Coding Practice: " + message;
    clearTimeout(el.__timer);
    el.__timer = setTimeout(() => el.remove(), 3500);
  }

  chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
    if (msg?.type === "CAPTURE_NOW") {
      capture("manual");
      sendResponse({ok:true});
    }
  });

  // Observe for a success verdict. User can also use the extension's Save button.
  const observer = new MutationObserver(() => {
    clearTimeout(debounce);
    debounce = setTimeout(() => {
      if (acceptedVisible()) capture("accepted-detected");
    }, 1200);
  });
  observer.observe(document.documentElement, {subtree:true, childList:true, characterData:true});
})();
