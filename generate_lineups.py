import json
import random

# ----- CONFIG -----

MAPS = [
    "Ascent", "Bind", "Haven", "Icebox",
    "Split", "Lotus", "Sunset", "Pearl", "Fracture"
]

AGENTS = [
    "Brimstone", "Viper", "Omen", "Astra", "Harbor", "Clove",
    "Sova", "Skye", "Fade", "KAY/O", "Breach", "Gekko",
    "Jett", "Raze", "Phoenix", "Reyna", "Neon", "Yoru",
    "Sage", "Killjoy", "Cypher", "Chamber", "Deadlock", "Iso"
]

# Rough abilities by “role” – you can tweak this
ABILITIES_BY_AGENT = {
    "Brimstone": ["Smoke", "Molly", "Ultimate"],
    "Viper": ["Molly", "Wall", "Ultimate"],
    "Omen": ["Smoke", "Teleport"],
    "Astra": ["Smoke", "Pull"],
    "Harbor": ["Wall", "Smoke"],
    "Clove": ["Smoke", "Molly"],

    "Sova": ["Recon", "Shock"],
    "Skye": ["Flash", "Dog"],
    "Fade": ["Recon", "Seize"],
    "KAY/O": ["Flash", "Knife"],
    "Breach": ["Flash", "Stun"],
    "Gekko": ["Mosh", "Wingman"],

    "Jett": ["Dash", "Smoke"],
    "Raze": ["Grenade", "BoomBot"],
    "Phoenix": ["Flash", "Molly"],
    "Reyna": ["Leer"],
    "Neon": ["Wall", "Stun"],
    "Yoru": ["Flash", "Teleport"],

    "Sage": ["Slow", "Wall"],
    "Killjoy": ["Molly", "Trap"],
    "Cypher": ["Trap", "Cam"],
    "Chamber": ["Trap", "Gun"],
    "Deadlock": ["Trap", "Wall"],
    "Iso": ["Shield", "Ultimate"]
}

# ----- GENERATION -----

def random_coord():
    # keep markers roughly inside the map
    return round(random.uniform(0.2, 0.8), 2)

lineups = []
lineup_id = 1

for m in MAPS:
    for a in AGENTS:
        abilities = ABILITIES_BY_AGENT.get(a, ["Utility"])

        # we will create 2 lineups per agent per map:
        #  - one for Attack A
        #  - one for Defense B
        for side, site in [("Attack", "A"), ("Defense", "B")]:
            ability = random.choice(abilities)

            lineup = {
                "id": lineup_id,
                "map": m,
                "agent": a,
                "ability": ability,
                "side": side,
                "site": site,
                "title": f"{m} {a} {side} {site} {ability} lineup",
                "description": (
                    f"Example {ability} lineup for {a} on {m} "
                    f"({side} {site}). Coordinates are synthetic; "
                    f"adjust based on your own strategy."
                ),
                "coordinates": {
                    "x": random_coord(),
                    "y": random_coord()
                }
            }

            lineups.append(lineup)
            lineup_id += 1

# ----- SAVE FILE -----

with open("lineups.json", "w", encoding="utf-8") as f:
    json.dump(lineups, f, indent=2)

print(f"Generated {len(lineups)} lineups into lineups.json")
