"""Builds assets/airports.js from the OurAirports airports.csv (public domain, https://ourairports.com/data/)."""
import csv
import json
import sys
import unicodedata

KEPT_TYPES = {"large_airport": 1, "medium_airport": 0}
SHORT_WORDS = {"FORT": "FT", "SAINT": "ST", "MOUNT": "MT"}


def board_text(name):
    """Returns `name` as uppercase A-Z and spaces, so it fits the split-flap character set."""
    plain = unicodedata.normalize("NFKD", name).encode("ascii", "ignore").decode().upper()
    words = "".join(c if c.isalnum() else " " for c in plain).split()
    return " ".join(SHORT_WORDS.get(w, w) for w in words)


def main(csv_path, out_path):
    rows = []
    with open(csv_path, newline="", encoding="utf-8") as f:
        for r in csv.DictReader(f):
            if r["type"] not in KEPT_TYPES or r["scheduled_service"] != "yes" or len(r["iata_code"]) != 3:
                continue
            city = board_text(r["municipality"])
            if not city:
                continue
            rows.append([r["iata_code"], round(float(r["latitude_deg"]), 2), round(float(r["longitude_deg"]), 2), city, KEPT_TYPES[r["type"]]])
    rows.sort()
    with open(out_path, "w", encoding="utf-8") as f:
        f.write("var AIRPORTS = " + json.dumps(rows, separators=(",", ":")) + ";\n")
        f.write('if (typeof module !== "undefined") module.exports = AIRPORTS;\n')
    print(f"{len(rows)} airports, {sum(r[4] for r in rows)} large", file=sys.stderr)


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
