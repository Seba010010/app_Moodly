import sqlite3
import sys
import os

# Add parent directory to path
sys.path.insert(0, os.path.dirname(os.path.dirname(__file__)))

# Connect to database
db_path = os.path.join(os.path.dirname(os.path.dirname(__file__)), 'moodly.db')
conn = sqlite3.connect(db_path)
cursor = conn.cursor()

# Update existing cards with tags
updates = [
    (1, 'trabajo'),      # Me sentí productivo
    (2, 'salud'),        # Hice ejercicio
    (3, 'salud'),        # Comí sano
    (4, 'bienestar'),    # Me sentí ansioso
    (5, 'salud'),        # Tuve una buena noche de sueño
]

for card_id, tag in updates:
    cursor.execute('UPDATE cards SET tag = ? WHERE id = ?', (tag, card_id))
    print(f'Updated card {card_id} with tag "{tag}"')

conn.commit()

# Show updated cards
print('\nCards after update:')
rows = cursor.execute('SELECT id, text, tag FROM cards').fetchall()
for row in rows:
    print(f'  ID {row[0]}: {row[1][:40]:40} -> tag={row[2]}')

conn.close()
print('\n✓ Tags updated successfully!')
