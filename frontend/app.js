const API = location.origin;
let token = sessionStorage.getItem("jairakshak-token");
let currentUser = null;
let map;
let incidentMarkers = [];
let rainChart;
let authMode = "login";

const $ = (selector) => document.querySelector(selector);

async function api(path, options = {}) {
  const headers = {"Content-Type": "application/json", ...(options.headers || {})};
  if (token) headers.Authorization = `Bearer ${token}`;
  const response = await fetch(`${API}${path}`, {...options, headers});
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.detail || `Request failed (${response.status})`);
  return data;
}

function setSystem(healthy) {
  $("#system-label").textContent = healthy ? "Command services online" : "Services unavailable";
  $("#system-detail").textContent = healthy ? "Backend reachable" : "Check backend configuration";
  $("#system-health").textContent = healthy ? "Online" : "Offline";
  $(".pulse").style.background = healthy ? "#30d158" : "#ff5d68";
  $("#system-time").textContent = new Date().toLocaleTimeString();
}

function initMap() {
  map = L.map("map").setView([28.6139, 77.2090], 11);
  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    attribution: "&copy; OpenStreetMap contributors",
  }).addTo(map);
}

function initChart() {
  const ctx = $("#rain-chart");
  rainChart = new Chart(ctx, {
    type: "line",
    data: {labels: [], datasets: [{label:"Rainfall (mm)",data:[],borderColor:"#29d5c3",backgroundColor:"#29d5c322",fill:true,tension:.35}]},
    options: {responsive:true,plugins:{legend:{display:false}},scales:{x:{grid:{color:"#23344b"}},y:{grid:{color:"#23344b"}}}},
  });
}

function renderIncidents(incidents) {
  $("#incident-count").textContent = incidents.length;
  const list = $("#incident-list");
  if (!incidents.length) {
    list.innerHTML = '<p class="muted">No incident records are currently available.</p>';
    return;
  }
  list.innerHTML = incidents.slice(0,8).map((item) => `
    <div class="incident-item"><strong>${escapeHtml(item.title)}</strong>
      <small>${escapeHtml(item.status)} · ${new Date(item.created_at).toLocaleString()}</small></div>`).join("");
  incidentMarkers.forEach(marker => marker.remove());
  incidentMarkers = incidents.map(item => L.marker([item.latitude,item.longitude]).addTo(map).bindPopup(escapeHtml(item.title)));
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, char => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[char]));
}

async function loadIncidents() {
  if (!token) {
    $("#incident-list").innerHTML = '<p class="muted">Sign in to load incident records.</p>';
    return;
  }
  try {
    renderIncidents(await api("/api/incidents"));
  } catch (error) {
    $("#incident-list").innerHTML = `<p class="muted">${escapeHtml(error.message)}</p>`;
  }
}

async function checkHealth() {
  try {
    await api("/api/health");
    setSystem(true);
  } catch {
    setSystem(false);
  }
}

async function loadMe() {
  if (!token) return;
  try {
    currentUser = await api("/api/auth/me");
    $("#role-chip").textContent = currentUser.role;
    $("#auth-button").textContent = "Sign out";
    applyRoleDashboard(currentUser.role);
  } catch {
    token = null;
    sessionStorage.removeItem("jairakshak-token");
  }

  function applyRoleDashboard(role) {
    const drainage = document.querySelector('[data-view="drainage"]');
    const recovery = document.querySelector('[data-view="recovery"]');
    drainage.hidden = role === "citizen";
    recovery.hidden = role === "citizen";
    $("#report-button").textContent = role === "citizen" ? "Report incident" : "View incident";
  }
}

function openAuth(mode = "login") {
  authMode = mode;
  $("#auth-title").textContent = mode === "login" ? "Sign in" : "Create account";
  $("#full-name").closest("label").hidden = mode === "login";
  $("#auth-submit").textContent = mode === "login" ? "Sign in" : "Create account";
  $("#auth-switch").textContent = mode === "login" ? "Create an account" : "Already registered";
  $("#auth-error").textContent = "";
  $("#auth-dialog").showModal();
}

$("#auth-button").addEventListener("click", () => {
  if (token) {
    token = null; currentUser = null;
    sessionStorage.removeItem("jairakshak-token");
    $("#auth-button").textContent = "Sign in";
    $("#role-chip").textContent = "Citizen";
    loadIncidents();
  } else openAuth();
});
$("#auth-switch").addEventListener("click", () => openAuth(authMode === "login" ? "register" : "login"));
document.querySelectorAll("[data-close]").forEach(button => button.addEventListener("click", () => button.closest("dialog").close()));

$("#auth-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  $("#auth-error").textContent = "";
  try {
    if (authMode === "register") {
      await api("/api/auth/register", {method:"POST",body:JSON.stringify({
        email:$("#email").value, full_name:$("#full-name").value,
        password:$("#password").value
      })});
    }
    const login = await api("/api/auth/login", {method:"POST",body:JSON.stringify({email:$("#email").value,password:$("#password").value})});
    token = login.access_token;
    sessionStorage.setItem("jairakshak-token", token);
    $("#auth-dialog").close();
    await loadMe();
    await loadIncidents();
  } catch (error) {
    $("#auth-error").textContent = error.message;
  }
});

$("#report-button").addEventListener("click", () => {
  if (!token) return openAuth();
  $("#incident-dialog").showModal();
});

$("#incident-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  try {
    await api("/api/incidents", {method:"POST",body:JSON.stringify({
      title:$("#incident-title").value, description:$("#incident-description").value,
      latitude:Number($("#incident-lat").value), longitude:Number($("#incident-lng").value)
    })});
    $("#incident-dialog").close();
    await loadIncidents();
  } catch (error) { $("#incident-error").textContent = error.message; }
});

$("#assistant-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const query = $("#assistant-input").value.trim();
  if (!query) return;
  $("#assistant-output").textContent = "Consulting configured agents…";
  try {
    const response = await api("/api/ai/assistant", {method:"POST",body:JSON.stringify({query,language:$("#language-select").value})});
    const content = response.result.available ? response.result.content : response.result.message;
    $("#assistant-output").textContent = content;
  } catch (error) { $("#assistant-output").textContent = error.message; }
});

$("#voice-button").addEventListener("click", () => {
  const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!Recognition) return $("#assistant-output").textContent = "Voice input is not supported by this browser.";
  const recognition = new Recognition();
  recognition.lang = $("#language-select").value === "hi" ? "hi-IN" : "en-IN";
  recognition.onresult = event => { $("#assistant-input").value = event.results[0][0].transcript; $("#assistant-form").requestSubmit(); };
  recognition.start();
});

$("#locate-button").addEventListener("click", () => {
  navigator.geolocation.getCurrentPosition(position => {
    map.setView([position.coords.latitude,position.coords.longitude],13);
    L.marker([position.coords.latitude,position.coords.longitude]).addTo(map).bindPopup("Your location").openPopup();
  }, () => $("#alert-banner").hidden = false);
});

document.querySelectorAll(".nav-item").forEach(button => button.addEventListener("click", () => {
  document.querySelectorAll(".nav-item").forEach(item => item.classList.remove("active"));
  button.classList.add("active");
  $("#page-title").textContent = button.textContent;
  document.querySelector(button.dataset.view === "assistant" ? ".assistant-panel" : ".dashboard-grid").scrollIntoView({behavior:"smooth"});
}));

initMap();
initChart();
checkHealth();
loadMe().finally(loadIncidents);
