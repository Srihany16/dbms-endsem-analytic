"""Convert the provided .xlsx extracts to CSV (raw, all columns as text) so DuckDB can load them."""
import sys, csv, os
from python_calamine import CalamineWorkbook
import glob
TABLES = ["player_profile", "purchase", "currency_spend", "ad_view", "player_day"]
up = sys.argv[1] if len(sys.argv) > 1 else "data"; out = sys.argv[2] if len(sys.argv) > 2 else "csv"
os.makedirs(out, exist_ok=True)
for name in TABLES:
    # accepts data/player_profile.xlsx or any file ending in player_profile.xlsx; a .csv already in data/ is copied as-is
    hits = sorted(glob.glob(os.path.join(up, f"*{name}.xlsx")))
    if not hits:
        import shutil; shutil.copy(os.path.join(up, f"{name}.csv"), os.path.join(out, f"{name}.csv")); print(name, "copied csv"); continue
    wb = CalamineWorkbook.from_path(hits[0])
    print(name, wb.sheet_names)
    rows = wb.get_sheet_by_index(0).to_python(skip_empty_area=False)
    with open(os.path.join(out, name + ".csv"), "w", newline="") as fh:
        w = csv.writer(fh)
        for r in rows: w.writerow(["" if v is None else v for v in r])
    print(name, len(rows)-1, "rows; header:", rows[0]); print("  sample:", rows[1])
