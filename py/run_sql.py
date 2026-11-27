"""Run a SQL file of '-- name: <id>' blocks against game.duckdb, save each result to out/<id>.csv.
Usage: python3 py/run_sql.py sql/10_part1.sql [--print]"""
import sys, re, os, duckdb
os.chdir(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
con = duckdb.connect('game.duckdb')
text = open(sys.argv[1]).read()
blocks = re.split(r'^-- name: (\w+)\s*$', text, flags=re.M)
for name, body in zip(blocks[1::2], blocks[2::2]):
    df = con.sql(body.strip().rstrip(';')).df()
    df.to_csv(f'out/{name}.csv', index=False)
    if '--print' in sys.argv:
        print(f'== {name} ({len(df)} rows)'); print(df.head(40).to_string(), '\n')
