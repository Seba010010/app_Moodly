import sqlite3
import json
import os

# Adjust path if your backend folder is elsewhere
DB_PATH = os.path.join(os.path.dirname(os.path.dirname(__file__)), 'moodly.db')

if not os.path.exists(DB_PATH):
    print('DB not found at', DB_PATH)
    raise SystemExit(1)

con = sqlite3.connect(DB_PATH)
cur = con.cursor()

# list tables
cur.execute("SELECT name FROM sqlite_master WHERE type='table'")
tables = [r[0] for r in cur.fetchall()]
print('Tables:', tables)

# Helper to pretty-print table rows
def dump_table(name):
    try:
        cur.execute(f"SELECT * FROM {name}")
        cols = [d[0] for d in cur.description]
        rows = cur.fetchall()
        print(f'--- {name} ({len(rows)} rows) ---')
        for r in rows:
            print(json.dumps(dict(zip(cols, r)), default=str, ensure_ascii=False))
    except Exception as e:
        print(f'Could not read {name}:', e)

# Common table names we expect
candidates = ['user', 'users', 'card', 'cards', 'entry', 'entries', 'answer', 'answers']
for t in candidates:
    if t in tables:
        dump_table(t)

# If specific tables exist, dump join of entries + answers
if 'entry' in tables and 'answer' in tables:
    print('\n--- entries join answers ---')
    try:
        cur.execute('''SELECT e.id as entry_id, e.user_id, e.date, e.notes, a.id as answer_id, a.card_id, a.value
                       FROM entry e JOIN answer a ON a.entry_id = e.id
                       ORDER BY e.date DESC''')
        cols = [d[0] for d in cur.description]
        rows = cur.fetchall()
        for r in rows:
            print(json.dumps(dict(zip(cols, r)), default=str, ensure_ascii=False))
    except Exception as e:
        print('join failed:', e)

con.close()
print('\nDone')
