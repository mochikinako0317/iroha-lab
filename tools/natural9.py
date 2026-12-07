"""Among fewest-word pangrams (k words), find the one using the commonest words (min total nf score).
Usage: .venv/bin/python tools/natural9.py data/lexicon.json <posset|all> k"""
import json, sys
from ortools.sat.python import cp_model
K = 'あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわをん'
W = json.load(open(sys.argv[1])); pos = None if sys.argv[2] == 'all' else set(sys.argv[2].split(',')); k = int(sys.argv[3])
best = {}
for w in W:
    if pos is not None and w['p'] not in pos: continue
    key = frozenset(w['k'])
    if key not in best or best[key]['s'] > w['s']: best[key] = w
sets = list(best); m = cp_model.CpModel(); x = [m.NewBoolVar('') for _ in sets]
for ch in K: m.AddExactlyOne(x[i] for i, s in enumerate(sets) if ch in s)
m.Add(sum(x) == k); m.Minimize(sum(best[s]['s'] * x[i] for i, s in enumerate(sets)))
sv = cp_model.CpSolver(); sv.parameters.num_workers = 8; sv.parameters.max_time_in_seconds = 600
st = sv.Solve(m)
ch = [best[sets[i]] for i in range(len(sets)) if sv.Value(x[i])]
print(sv.StatusName(st), 'total score', int(sv.ObjectiveValue()), f'bound {sv.BestObjectiveBound():.0f}', f'{sv.WallTime():.0f}s')
print(' / '.join(f"{w['w']}({w['r']}) s={w['s']}" for w in ch))
