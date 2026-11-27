import duckdb, pandas as pd
pd.set_option('display.width',250); pd.set_option('display.max_columns',40); pd.set_option('display.max_rows',200)
def con(): return duckdb.connect('/home/claude/endsem/game.duckdb')
def q(c, s): return c.sql(s).df()
