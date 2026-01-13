from flask import Flask, request, jsonify
import json
import os

# Serve static files (HTML/CSS/JS/JSON) from this folder
BASE_DIR = os.path.dirname(os.path.abspath(__file__))

app = Flask(
    __name__,
    static_folder=BASE_DIR,      # serve files from current folder
    static_url_path=""           # so /app.html, /app.css etc. work
)

# ---------- Load lineups from JSON ----------

LINEUPS_PATH = os.path.join(BASE_DIR, "lineups.json")

with open(LINEUPS_PATH, "r", encoding="utf-8") as f:
    LINEUPS = json.load(f)


# ---------- Routes for frontend ----------

@app.route("/")
def index():
    # serve the new landing page
    return app.send_static_file("index.html")



# ---------- Simple API endpoints ----------

@app.route("/api/lineups", methods=["GET"])
def get_lineups():
    """Return all lineups as JSON."""
    return jsonify(LINEUPS)


@app.route("/api/ai-query", methods=["POST"])
def ai_query():
    """
    Very simple 'AI' assistant:
    - Reads the user prompt and current filters from the frontend
    - Filters the lineups
    - Returns a text answer listing the best-matching lineups
    """
    data = request.get_json(force=True) or {}

    prompt = (data.get("prompt") or "").strip().lower()
    filters = data.get("filters") or {}

    map_name = filters.get("map")
    agent = filters.get("agent")
    side = filters.get("side")
    ability = filters.get("ability")

    # Start from all lineups
    candidates = LINEUPS

    # Apply structured filters
    def matches(l):
      # Map
      if map_name and l.get("map") != map_name:
          return False
      # Agent
      if agent and l.get("agent") != agent:
          return False
      # Side
      if side and l.get("side") != side:
          return False
      # Ability
      if ability and ability != "All":
          if not l.get("ability") or l["ability"].lower() != ability.lower():
              return False
      return True

    candidates = [l for l in candidates if matches(l)]

    # Apply text search on top using the prompt
    if prompt:
        scored = []
        for l in candidates:
            blob = " ".join(
                [
                    l.get("title", ""),
                    l.get("description", ""),
                    l.get("map", ""),
                    l.get("agent", ""),
                    l.get("side", ""),
                    l.get("ability", ""),
                    " ".join(l.get("tags", [])),
                ]
            ).lower()

            score = 0
            for word in prompt.split():
                if word in blob:
                    score += 1
            if score > 0:
                scored.append((score, l))

        scored.sort(key=lambda x: x[0], reverse=True)
        candidates = [l for score, l in scored]

    # Build a human-readable answer
    if not candidates:
        answer = (
            "I couldn’t find any lineups that match your request and filters. "
            "Try changing the map/agent/side or using simpler wording."
        )
        return jsonify({"answer": answer, "results": []})

    top = candidates[:3]

    lines = []
    lines.append("Here are some lineups that match your situation:\n")

    for l in top:
        line = f"- {l.get('title', 'Unknown')} "
        line += f"({l.get('agent')} on {l.get('map')} – {l.get('side')}, {l.get('ability')}"
        if l.get("site"):
            line += f", site {l['site']}"
        line += ")\n"

        desc = l.get("description", "")
        if desc:
            line += f"  → {desc}\n"

        tags = l.get("tags") or []
        if tags:
            line += "  Tags: " + ", ".join(tags) + "\n"

        lines.append(line)

    answer = "\n".join(lines)

    return jsonify({"answer": answer, "results": top})


if __name__ == "__main__":
    app.run(debug=True)

@app.route("/")
def home():
    return app.send_static_file("index.html")

@app.route("/strategy.html")
def strategy():
    return app.send_static_file("strategy.html")

@app.route("/lineups.html")
def lineups():
    return app.send_static_file("lineups.html")

@app.route("/ai.html")
def ai():
    return app.send_static_file("ai.html")

