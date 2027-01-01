import csv
import glob
import json
import os

files = glob.glob("*.csv") + glob.glob("*.csv.txt")
if not files:
    print("No CSV file found in:", os.getcwd())
    print("Files currently here:", os.listdir("."))
    raise SystemExit(1)

csv_file = files[0]
print(f"Found spreadsheet: {csv_file}")

def parse_list(val):
    return [item.strip() for item in (val or "").split("|") if item.strip()]

def parse_presets(val):
    presets = []
    for item in (val or "").split("|"):
        if not item.strip():
            continue
        parts = item.strip().split(":")
        if len(parts) == 4:
            presets.append({
                "label": parts[0].strip(),
                "mg": float(parts[1]),
                "vol": float(parts[2]),
                "unit": parts[3].strip()
            })
    return presets

drugs = []
with open(csv_file, mode="r", encoding="utf-8-sig", errors="replace") as f:
    reader = csv.DictReader(f)
    for line_num, row in enumerate(reader, start=2):
        if not row.get("id") or not row.get("category"):
            print(f"Skipping incomplete row at line {line_num}: {row.get('id')}")
            continue
        try:
            drugs.append({
                "id": row["id"].strip(),
                "inn_name": row["inn_name"].strip(),
                "aliases": parse_list(row["aliases"]),
                "category": row["category"].strip(),
                "dosing": {
                    "pediatric": {
                        "mg_per_kg_per_dose": float(row["ped_mg_kg"]),
                        "frequency_hours": int(row["ped_freq_hr"]),
                        "max_single_mg": float(row["ped_max_single_mg"]),
                        "max_daily_mg_per_kg": float(row["ped_max_daily_mg_kg"]),
                        "min_age_months": int(row["min_age_months"]),
                        "pediatric_warning": (row.get("ped_warning") or "").strip()
                    },
                    "adult": {
                        "fixed_single_mg": float(row["adult_single_mg"]),
                        "frequency_hours": int(row["adult_freq_hr"]),
                        "max_daily_mg": float(row["adult_max_daily_mg"])
                    }
                },
                "protocol_only": (float(row["adult_single_mg"]) == 0 and float(row["ped_mg_kg"]) == 0),
                "presets": parse_presets(row["presets"]),
                "monograph": {
                    "indications": parse_list(row["indications"]),
                    "contraindications": parse_list(row["contraindications"]),
                    "side_effects": parse_list(row["side_effects"]),
                    "adverse_effects": parse_list(row["adverse_effects"])
                }
            })
        except Exception as e:
            print(f"Error on line {line_num} ({row.get('id')}): {e}")

with open("drugs.json", mode="w", encoding="utf-8") as out:
    json.dump(drugs, out, indent=2, ensure_ascii=False)

print(f"Successfully built drugs.json with {len(drugs)} drugs!")
