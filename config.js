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
      try { localStorage.setItem("appstore_apps", JSON.stringify(apps)); } catch (e) {}
      return apps;
    }
  } catch (e) {}
  try {
    apps = JSON.parse(localStorage.getItem("appstore_apps") || "[]");
  } catch (e) {
    apps = [];
  }
  return apps;
}

async function saveApps() {
  // localStorage फुल होने पर भी एरर नहीं आएगा
  try {
    localStorage.setItem("appstore_apps", JSON.stringify(apps));
  } catch (e) {
    console.warn("LocalStorage full, saving directly to GitHub...");
  }

  if (!GH.token) {
    showToast("⚠️ GitHub Token सेट नहीं है! एडमिन पैनल में Token डालें।");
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

// असली अपलोड प्रतिशत (0% - 100%) के साथ GitHub पर APK अपलोड करने का फ़ंक्शन
function uploadApkToGitHub(file, onProgress) {
  return new Promise((resolve, reject) => {
    if (!GH.token) {
      reject(new Error("GitHub Token सेट नहीं है! पहले एडमिन पैनल में Token डालें।"));
      return;
    }

    const safeName = Date.now() + "_" + file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
    const path = `apks/${safeName}`;

    const reader = new FileReader();
    reader.onload = () => {
      const base64Data = reader.result.split(",")[1];
      const xhr = new XMLHttpRequest();

      xhr.open("PUT", `https://api.github.com/repos/${GH.user}/${GH.repo}/contents/${path}`);
      xhr.setRequestHeader("Authorization", `token ${GH.token}`);
      xhr.setRequestHeader("Content-Type", "application/json");

      xhr.upload.onprogress = (e) => {
        if (e.lengthComputable && typeof onProgress === "function") {
          const percent = Math.round((e.loaded / e.total) * 100);
          onProgress(percent);
        }
      };

      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          resolve(`https://raw.githubusercontent.com/${GH.user}/${GH.repo}/main/${path}`);
        } else {
          try {
            const err = JSON.parse(xhr.responseText);
            reject(new Error(err.message || "APK अपलोड फ़ेल हो गया (फ़ाइल 25MB से छोटी रखें)"));
          } catch {
            reject(new Error("APK अपलोड फ़ेल हो गया!"));
          }
        }
      };

      xhr.onerror = () => reject(new Error("नेटवर्क एरर! इंटरनेट कनेक्शन जांचें।"));

      xhr.send(JSON.stringify({
        message: `Upload APK: ${safeName}`,
        content: base64Data
      }));
    };

    reader.onerror = () => reject(new Error("फ़ाइल पढ़ने में दिक्कत आई"));
    reader.readAsDataURL(file);
  });
}

// फोटो और स्क्रीनशॉट को ऑटो-कम्प्रेस (छोटा) करने वाला फ़ंक्शन ताकि quota एरर न आए
function fileToBase64(file, maxWidth = 600, quality = 0.65) {
  return new Promise((resolve) => {
    const r = new FileReader();
    r.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        let w = img.width;
        let h = img.height;
        if (w > maxWidth) {
          h = Math.round((h * maxWidth) / w);
          w = maxWidth;
        }
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL("image/jpeg", quality));
      };
      img.onerror = () => resolve(r.result);
      img.src = r.result;
    };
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
