const ADMIN_PASS = "8409821498";
const GH_DEFAULT_USER = "mahtomanoj3579-gif";
const GH_DEFAULT_REPO = "App";
const GH_FILE = "apps.json";

var GH = {
  user: localStorage.getItem("gh_user") || GH_DEFAULT_USER,
  repo: localStorage.getItem("gh_repo") || GH_DEFAULT_REPO,
  token: localStorage.getItem("gh_token") || ""
};

var currentUser = localStorage.getItem("appstore_user") || "";
var apps = [];
var fileSha = null;

function showToast(msg) {
  let t = document.getElementById("toast");
  if (!t) {
    t = document.createElement("div");
    t.id = "toast";
    t.className = "toast";
    document.body.appendChild(t);
  }
  t.textContent = msg;
  t.style.display = "block";
  setTimeout(() => t.style.display = "none", 3000);
}

async function loadApps() {
  try {
    const headers = {};
    if (GH.token) headers["Authorization"] = `token ${GH.token}`;
    const res = await fetch(`https://api.github.com/repos/${GH.user}/${GH.repo}/contents/${GH_FILE}?t=${Date.now()}`, { headers });
    if (res.ok) {
      const data = await res.json();
      fileSha = data.sha;
      const decoded = decodeURIComponent(escape(atob(data.content.replace(/\n/g, ""))));
      apps = JSON.parse(decoded);
      localStorage.setItem("appstore_apps", JSON.stringify(apps));
      return apps;
    }
  } catch (e) {}
  apps = JSON.parse(localStorage.getItem("appstore_apps") || "[]");
  return apps;
}

async function saveApps() {
  localStorage.setItem("appstore_apps", JSON.stringify(apps));
  if (!GH.token) {
    showToast("⚠️ GitHub Token सेट नहीं है (केवल इसी फ़ोन में सेव हुआ)");
    return false;
  }
  try {
    const content = btoa(unescape(encodeURIComponent(JSON.stringify(apps, null, 2))));
    const body = { message: "Update apps.json", content };
    if (fileSha) body.sha = fileSha;

    const res = await fetch(`https://api.github.com/repos/${GH.user}/${GH.repo}/contents/${GH_FILE}`, {
      method: "PUT",
      headers: {
        "Authorization": `token ${GH.token}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify(body)
    });
    if (res.ok) {
      const data = await res.json();
      fileSha = data.content.sha;
      showToast("✅ GitHub पर सेव हो गया!");
      return true;
    } else {
      showToast("❌ GitHub सेव एरर! एडमिन में Token जांचें");
      return false;
    }
  } catch (e) {
    showToast("❌ नेटवर्क एरर!");
    return false;
  }
}

async function uploadApkToGitHub(file) {
  if (!GH.token) {
    throw new Error("GitHub Token सेट नहीं है! पहले एडमिन पैनल में Token डालें।");
  }
  const safeName = Date.now() + "_" + file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
  const path = `apks/${safeName}`;

  const base64Data = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result.split(",")[1]);
    reader.onerror = () => reject(new Error("फ़ाइल पढ़ने में दिक्कत आई"));
    reader.readAsDataURL(file);
  });

  const res = await fetch(`https://api.github.com/repos/${GH.user}/${GH.repo}/contents/${path}`, {
    method: "PUT",
    headers: {
      "Authorization": `token ${GH.token}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      message: `Upload APK: ${safeName}`,
      content: base64Data
    })
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message || "APK अपलोड फ़ेल हो गया (फ़ाइल 25MB से छोटी रखें)");
  }

  return `https://raw.githubusercontent.com/${GH.user}/${GH.repo}/main/${path}`;
}

function fileToBase64(file) {
  return new Promise((res) => {
    const r = new FileReader();
    r.onload = () => res(r.result);
    r.readAsDataURL(file);
  });
}

function updateHeaderAuth() {
  const btn = document.getElementById("profileBtn");
  if (!btn) return;
  const user = localStorage.getItem("appstore_user") || "";
  currentUser = user;
  if (user) {
    const names = JSON.parse(localStorage.getItem("appstore_names") || "{}");
    const displayName = names[user] || user;
    btn.textContent = "👤 " + displayName;
    btn.onclick = () => { location.href = "profile.html"; };
  } else {
    btn.textContent = "👤 लॉगिन करें";
    btn.onclick = () => { location.href = "upload.html"; };
  }
}
