"""Build game.duckdb from csv/ (run py/00_convert.py first): raw -> typed -> clean."""
import os, duckdb
os.chdir(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
con = duckdb.connect('game.duckdb')
for f in ['sql/00_load_raw.sql', 'sql/01_typed.sql', 'sql/02_clean.sql']:
    con.execute(open(f).read()); print('ran', f)
