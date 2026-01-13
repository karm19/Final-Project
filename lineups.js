// --- CONFIG ---

const MAP_IMAGES = {
  Ascent: "maps/ascent.png",
  Bind: "maps/bind.png",
  Haven: "maps/haven.png",
  Icebox: "maps/icebox.png",
  Split: "maps/split.png",
  Lotus: "maps/lotus.png",
  Sunset: "maps/sunset.png",
  Pearl: "maps/pearl.png",
  Fracture: "maps/fracture.png"
};

const AGENT_NAMES = [
  "Brimstone", "Viper", "Omen", "Astra", "Harbor", "Clove",
  "Sova", "Skye", "Fade", "KAY/O", "Breach", "Gekko",
  "Jett", "Raze", "Phoenix", "Reyna", "Neon", "Yoru",
  "Sage", "Killjoy", "Cypher", "Chamber", "Deadlock", "Iso"
];

function safeName(name) {
  return name.toLowerCase().replace(/[^a-z0-9]/g, "");
}

let allLineups = [];

// --- INIT ---

document.addEventListener("DOMContentLoaded", () => {
  loadLineups();
});

async function loadLineups() {
  try {
    const res = await fetch("lineups.json");
    allLineups = await res.json();
  } catch (err) {
    console.error("Failed to load lineups.json", err);
    allLineups = [];
  }

  initUI();
}

function initUI() {
  const mapSelect = document.getElementById("mapSelect");
  const maps = Object.keys(MAP_IMAGES);

  if (!maps.length) return;

  mapSelect.innerHTML = maps
    .map((m) => `<option value="${m}">${m}</option>`)
    .join("");

  mapSelect.value = maps[0];

  mapSelect.addEventListener("change", () => {
    renderAgents();
    renderLineups();
    updateMapImage();
  });

  renderAgents();
  renderLineups();
  updateMapImage();
}

// --- HELPERS ---

function getCurrentMap() {
  const select = document.getElementById("mapSelect");
  return select.value;
}

function getCurrentAgent() {
  const active = document.querySelector(".agent-btn.active");
  return active ? active.dataset.agent : null;
}

// --- AGENTS ---

function renderAgents() {
  const container = document.getElementById("agentList");
  const map = getCurrentMap();
  container.innerHTML = "";

  const agentsWithLineups = new Set(
    allLineups.filter((l) => l.map === map).map((l) => l.agent)
  );

  AGENT_NAMES.forEach((agent) => {
    const btn = document.createElement("button");
    btn.className = "agent-btn";
    btn.dataset.agent = agent;

    const img = document.createElement("img");
    img.className = "agent-icon";
    img.src = `agents/${safeName(agent)}.png`;
    img.alt = agent;

    const span = document.createElement("span");
    span.className = "agent-name";
    span.textContent = agent;

    btn.appendChild(img);
    btn.appendChild(span);
    container.appendChild(btn);

    if (!agentsWithLineups.has(agent)) {
      btn.classList.add("no-lineups");
    }

    btn.addEventListener("click", () => {
      document.querySelectorAll(".agent-btn").forEach((b) =>
        b.classList.remove("active")
      );
      btn.classList.add("active");
      renderLineups();
    });
  });

  const first = container.querySelector(".agent-btn");
  if (first) first.classList.add("active");
}

// --- LINEUPS ---

function renderLineups() {
  const container = document.getElementById("lineupList");
  const map = getCurrentMap();
  const agent = getCurrentAgent();

  const relevant = allLineups.filter((l) => {
    if (l.map !== map) return false;
    if (agent && l.agent !== agent) return false;
    return true;
  });

  container.innerHTML = "";

  if (!relevant.length) {
    container.innerHTML =
      '<p class="empty-text">No lineups yet for this selection.</p>';
    renderMarkers([]);
    updateMapTitle();
    return;
  }

  relevant.forEach((l) => {
    const item = document.createElement("div");
    item.className = "lineup-item";
    item.dataset.id = l.id;

    item.innerHTML = `
      <div class="lineup-title">${l.title}</div>
      <div class="lineup-meta">${l.agent} • ${l.ability} • ${l.site || ""} ${
      l.side ? "• " + l.side : ""
    }</div>
    `;

    item.addEventListener("click", () => {
      highlightLineup(l.id);
    });

    container.appendChild(item);
  });

  renderMarkers(relevant);
  updateMapTitle();
}

// --- MAP + MARKERS ---

function updateMapImage() {
  const map = getCurrentMap();
  const imgEl = document.getElementById("mapImage");
  const meta = document.getElementById("mapMeta");

  const path = MAP_IMAGES[map];
  imgEl.style.backgroundImage = path ? `url(${path})` : "none";
  meta.textContent = "Click a lineup on the left to highlight it.";
  updateMapTitle();
}

function updateMapTitle() {
  const map = getCurrentMap();
  const agent = getCurrentAgent();
  const titleEl = document.getElementById("mapTitle");

  if (map && agent) {
    titleEl.textContent = `${map} – ${agent} lineups`;
  } else if (map) {
    titleEl.textContent = map;
  } else {
    titleEl.textContent = "Map";
  }
}

function renderMarkers(lineups) {
  const container = document.getElementById("mapMarkers");
  container.innerHTML = "";

  lineups.forEach((l) => {
    if (!l.coordinates) return;
    const marker = document.createElement("div");
    marker.className = "map-marker";
    marker.dataset.id = l.id;

    marker.style.left = (l.coordinates.x * 100).toFixed(2) + "%";
    marker.style.top = (l.coordinates.y * 100).toFixed(2) + "%";

    marker.addEventListener("click", () => {
      highlightLineup(l.id);
    });

    container.appendChild(marker);
  });
}

function highlightLineup(id) {
  document.querySelectorAll(".lineup-item").forEach((el) => {
    el.classList.toggle("active", String(el.dataset.id) === String(id));
  });
  document.querySelectorAll(".map-marker").forEach((el) => {
    el.classList.toggle("active", String(el.dataset.id) === String(id));
  });
}

document.addEventListener("DOMContentLoaded", () => {
  const currentPage = window.location.pathname.split("/").pop() || "index.html";

  document.querySelectorAll(".nav a").forEach(link => {
    const route = link.getAttribute("data-route");

    if (route === currentPage) {
      link.classList.add("active");
    } else {
      link.classList.remove("active");
    }
  });
});
