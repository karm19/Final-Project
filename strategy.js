// =====================
// CONFIG
// =====================

// Map name -> minimap image (adjust paths to your actual files)
const MAP_IMAGES = {
  Ascent: "maps/ascent.png",
  Icebox: "maps/icebox.png",
  Bind: "maps/bind.png",
  Haven: "maps/haven.png",
  Split: "maps/split.png",
  Lotus: "maps/lotus.png",
  Sunset: "maps/sunset.png",
  Pearl: "maps/pearl.png",
  Fracture: "maps/fracture.png"
};

// Agents you support in the strategy editor
const AGENT_NAMES = [
  "Brimstone", "Viper", "Omen", "Astra", "Harbor", "Clove",
  "Sova", "Skye", "Fade", "KAY/O", "Breach", "Gekko",
  "Jett", "Raze", "Phoenix", "Reyna", "Neon", "Yoru",
  "Sage", "Killjoy", "Cypher", "Chamber", "Deadlock", "Iso"
];

// Will be auto-filled from /abilities folder
// abilitiesByAgent["Sova"] = [ { id: "sova_reconbolt", label: "Reconbolt" }, ... ]
const abilitiesByAgent = {};

// =====================
// STATE
// =====================

// structure: strategies[map][side][step] = [{id, agent, team, ability, x,y}]
let strategies = {};
let currentMap = "Ascent";
let currentSide = "Attack";
let currentStep = 1;
let currentTeam = "ally";
let selectedAgent = null;
let currentAbility = null;
let dragState = null;

// =====================
// HELPERS
// =====================

function safeName(name) {
  return name.toLowerCase().replace(/[^a-z0-9]/g, "");
}

function abilityKey(name) {
  return name.toLowerCase().replace(/[^a-z0-9]/g, "");
}

function loadStrategies() {
  try {
    const raw = localStorage.getItem("karm_strategies");
    strategies = raw ? JSON.parse(raw) : {};
  } catch (e) {
    strategies = {};
  }
}

function saveStrategies() {
  localStorage.setItem("karm_strategies", JSON.stringify(strategies));
}

function getStepArray() {
  if (!strategies[currentMap]) strategies[currentMap] = {};
  if (!strategies[currentMap][currentSide]) strategies[currentMap][currentSide] = {};
  if (!strategies[currentMap][currentSide][currentStep]) {
    strategies[currentMap][currentSide][currentStep] = [];
  }
  return strategies[currentMap][currentSide][currentStep];
}

function getAbilityLabel(abilityId) {
  for (const agent in abilitiesByAgent) {
    const found = abilitiesByAgent[agent].find((a) => a.id === abilityId);
    if (found) return found.label;
  }
  return abilityId;
}

// =====================
// AUTO-LOAD ABILITIES FROM /abilities FOLDER
// =====================
// This relies on your dev server (e.g. VS Code Live Server) exposing
// a directory listing for /abilities. If you ever move to a backend,
// you can replace this with a small API that returns the file list.

function autoLoadAbilities() {
  const base = "abilities/";

  // initialise empty arrays
  AGENT_NAMES.forEach((agent) => {
    abilitiesByAgent[agent] = [];
  });

  fetch(base)
    .then((res) => res.text())
    .then((html) => {
      const files = [];
      const regex = /href="([^"]+\.png)"/gi;
      let match;
      while ((match = regex.exec(html)) !== null) {
        const href = match[1];
        const fileName = href.split("/").pop().split("?")[0];
        if (fileName.toLowerCase().endsWith(".png")) {
          files.push(fileName.replace(/\.png$/i, ""));
        }
      }

      files.forEach((name) => {
        // expected format: agent_abilityname e.g. sova_shockbolt
        const parts = name.split("_");
        if (parts.length < 2) return;

        const agentSlug = parts[0]; // sova
        const abilitySlug = parts.slice(1).join("_"); // shockbolt / huntersfury ...

        const agentName = AGENT_NAMES.find(
          (a) => safeName(a) === agentSlug.toLowerCase()
        );
        if (!agentName) return;

        const label = abilitySlug
          .replace(/_/g, " ")
          .replace(/\b\w/g, (c) => c.toUpperCase());

        abilitiesByAgent[agentName].push({
          id: name, // full id e.g. "sova_shockbolt"
          label
        });
      });

      console.log("Loaded abilities:", abilitiesByAgent);

      // refresh UI for current agent now that data is available
      if (selectedAgent) {
        renderAbilitiesForAgent(selectedAgent);
      }
    })
    .catch((err) => {
      console.error("Failed to auto-load abilities from /abilities:", err);
    });
}

// =====================
// UI SETUP
// =====================

function initSequenceButtons() {
  const container = document.getElementById("sequenceSteps");
  container.innerHTML = "";
  for (let i = 1; i <= 10; i++) {
    const btn = document.createElement("button");
    btn.textContent = i;
    btn.className = "sequence-step" + (i === 1 ? " active" : "");
    btn.dataset.step = i;
    btn.addEventListener("click", () => {
      currentStep = i;
      document.querySelectorAll(".sequence-step").forEach((b) =>
        b.classList.remove("active")
      );
      btn.classList.add("active");
      updateMapTitle();
      updateDeleteStepLabel();
      renderTokens();
    });
    container.appendChild(btn);
  }
}

function initAgents() {
  const scroller = document.getElementById("agentScroller");
  scroller.innerHTML = "";

  AGENT_NAMES.forEach((agent, index) => {
    const chip = document.createElement("button");
    chip.className = "agent-chip";
    chip.dataset.agent = agent;

    const img = document.createElement("img");
    img.src = `agents/${safeName(agent)}.png`;
    img.alt = agent;

    chip.appendChild(img);
    scroller.appendChild(chip);

    chip.addEventListener("click", () => {
      document.querySelectorAll(".agent-chip").forEach((c) =>
        c.classList.remove("active")
      );
      chip.classList.add("active");
      selectedAgent = agent;
      renderAbilitiesForAgent(agent);
    });

    // select first agent by default
    if (index === 0) {
      chip.classList.add("active");
      selectedAgent = agent;
    }
  });

  if (selectedAgent) {
    renderAbilitiesForAgent(selectedAgent);
  }
}

function renderAbilitiesForAgent(agent) {
  const container = document.getElementById("abilityList");
  container.innerHTML = "";

  const abilities = abilitiesByAgent[agent];
  if (!abilities || abilities.length === 0) {
    currentAbility = null;
    return;
  }

  abilities.forEach((ab, index) => {
    const btn = document.createElement("button");
    btn.className = "ability-icon-btn";
    btn.dataset.ability = ab.id;
    btn.title = ab.label;

    const img = document.createElement("img");
    img.src = `abilities/${ab.id}.png`; // e.g. abilities/sova_shockbolt.png
    img.alt = ab.label;

    btn.appendChild(img);

    if (index === 0) {
      btn.classList.add("active");
      currentAbility = ab.id;
    }

    btn.addEventListener("click", () => {
      document.querySelectorAll(".ability-icon-btn").forEach((b) =>
        b.classList.remove("active")
      );
      btn.classList.add("active");
      currentAbility = ab.id;
    });

    container.appendChild(btn);
  });
}

function initSideToggle() {
  document.querySelectorAll(".side-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".side-btn").forEach((b) =>
        b.classList.remove("active")
      );
      btn.classList.add("active");
      currentSide = btn.dataset.side;
      updateMapTitle();
      renderTokens();
    });
  });
}

function initTeamToggle() {
  document.querySelectorAll(".team-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".team-btn").forEach((b) =>
        b.classList.remove("active")
      );
      btn.classList.add("active");
      currentTeam = btn.dataset.team; // ally or enemy
    });
  });
}

function initMapSelect() {
  const select = document.getElementById("mapSelect");
  select.innerHTML = Object.keys(MAP_IMAGES)
    .map((m) => `<option value="${m}">${m}</option>`)
    .join("");

  select.value = currentMap;

  select.addEventListener("change", () => {
    currentMap = select.value;
    updateMapBackground();
    updateMapTitle();
    renderTokens();
  });

  updateMapBackground();
}

function updateMapBackground() {
  const surface = document.getElementById("mapSurface");
  const img = MAP_IMAGES[currentMap];
  surface.style.backgroundImage = img ? `url(${img})` : "none";
}

function updateMapTitle() {
  const title = document.getElementById("mapTitle");
  title.textContent = `${currentMap} • ${currentSide} • Step ${currentStep}`;
}

function updateDeleteStepLabel() {
  const btn = document.getElementById("clearStepBtn");
  if (btn) {
    btn.textContent = `Sequence Step ${currentStep}`;
  }
}

// =====================
// MAP INTERACTION
// =====================

function initMapClick() {
  const surface = document.getElementById("mapSurface");

  surface.addEventListener("click", (e) => {
    if (!selectedAgent) {
      alert("Select an agent from the bottom bar first.");
      return;
    }

    const rect = surface.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;

    const stepArray = getStepArray();
    const id = Date.now().toString(36) + Math.random().toString(36).slice(2);

    stepArray.push({
      id,
      agent: selectedAgent,
      team: currentTeam,
      ability: currentAbility, // ability id like "sova_shockbolt"
      x,
      y
    });

    saveStrategies();
    renderTokens();
  });
}

function renderTokens() {
  const container = document.getElementById("mapTokens");
  container.innerHTML = "";
  const stepArray = getStepArray();

  stepArray.forEach((piece) => {
    const token = document.createElement("div");

    let abilityClass = "";
    if (piece.ability) {
      abilityClass = " ability-" + abilityKey(piece.ability);
    }

    token.className =
      "agent-token" +
      (piece.team === "enemy" ? " enemy" : "") +
      abilityClass;

    token.dataset.id = piece.id;
    token.style.left = piece.x + "%";
    token.style.top = piece.y + "%";

    const img = document.createElement("img");
    img.src = `agents/${safeName(piece.agent)}.png`;
    img.alt = piece.agent;

    token.title = piece.ability
      ? `${piece.agent} – ${getAbilityLabel(piece.ability)}`
      : piece.agent;

    token.appendChild(img);

    // right-click to delete
    token.addEventListener("contextmenu", (e) => {
      e.preventDefault();
      const arr = getStepArray();
      const idx = arr.findIndex((p) => p.id === piece.id);
      if (idx !== -1) {
        arr.splice(idx, 1);
        saveStrategies();
        renderTokens();
      }
    });

    // drag to move
    attachDragHandlers(token, piece);

    container.appendChild(token);
  });
}

function attachDragHandlers(token, piece) {
  const surface = document.getElementById("mapSurface");

  token.addEventListener("mousedown", (e) => {
    if (e.button !== 0) return; // left click only
    e.preventDefault();

    const rect = surface.getBoundingClientRect();

    dragState = {
      piece,
      rect,
      token
    };

    document.addEventListener("mousemove", onDragMove);
    document.addEventListener("mouseup", onDragEnd);
  });
}

function onDragMove(e) {
  if (!dragState) return;
  const { piece, rect, token } = dragState;

  const x = ((e.clientX - rect.left) / rect.width) * 100;
  const y = ((e.clientY - rect.top) / rect.height) * 100;

  const clampedX = Math.min(98, Math.max(2, x));
  const clampedY = Math.min(98, Math.max(2, y));

  piece.x = clampedX;
  piece.y = clampedY;

  token.style.left = clampedX + "%";
  token.style.top = clampedY + "%";
}

function onDragEnd() {
  if (!dragState) return;
  dragState = null;
  saveStrategies();
  document.removeEventListener("mousemove", onDragMove);
  document.removeEventListener("mouseup", onDragEnd);
}

// =====================
// CLEAR BUTTONS
// =====================

function initClearButtons() {
  document.getElementById("clearStepBtn").addEventListener("click", () => {
    if (
      !strategies[currentMap] ||
      !strategies[currentMap][currentSide] ||
      !strategies[currentMap][currentSide][currentStep]
    ) {
      return;
    }
    strategies[currentMap][currentSide][currentStep] = [];
    saveStrategies();
    renderTokens();
  });

  document.getElementById("clearAllBtn").addEventListener("click", () => {
    if (confirm("Clear all steps for this map & side?")) {
      if (strategies[currentMap] && strategies[currentMap][currentSide]) {
        strategies[currentMap][currentSide] = {};
      }
      saveStrategies();
      renderTokens();
    }
  });
}

// =====================
// INIT
// =====================

document.addEventListener("DOMContentLoaded", () => {
  loadStrategies();
  initSequenceButtons();
  initAgents();
  initSideToggle();
  initTeamToggle();
  initMapSelect();
  initMapClick();
  initClearButtons();
  updateMapTitle();
  updateDeleteStepLabel();
  renderTokens();
  autoLoadAbilities(); // <-- discovers all ability PNGs automatically
});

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
