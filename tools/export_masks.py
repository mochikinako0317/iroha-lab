"""lexicon.json -> mask files for the C++ counter.
Usage: python3 -I tools/export_masks.py data/lexicon.json <posset|all> out.txt
Each line: <mask> <number of distinct kana strings with that kana set>"""
import json, sys
from collections import Counter
K = 'あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわをん'
W = json.load(open(sys.argv[1]))
pos = None if sys.argv[2] == 'all' else set(sys.argv[2].split(','))
strings = {w['k'] for w in W if not w.get('f') and (pos is None or w['p'] in pos)}
c = Counter(sum(1 << K.index(ch) for ch in s) for s in strings)
with open(sys.argv[3], 'w') as f:
    for m, n in sorted(c.items()): f.write(f'{m} {n}\n')
print(len(strings), 'strings,', len(c), 'masks')
