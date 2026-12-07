"""Fewest-words perfect pangram via CP-SAT.
Usage: .venv/bin/python tools/minwords_cpsat.py data/lexicon.json <posset|all> [enumerate_limit]
Prints the minimum number of words, then (optionally) enumerates optimal covers by kana set,
showing the most frequent word for each set."""
import json, sys
from ortools.sat.python import cp_model
K = 'あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわをん'
W = json.load(open(sys.argv[1]))
pos = None if sys.argv[2] == 'all' else set(sys.argv[2].split(','))
lim = int(sys.argv[3]) if len(sys.argv) > 3 else 0
best = {}
for w in W:
    if pos is not None and w['p'] not in pos: continue
    key = frozenset(w['k'])
    best.setdefault(key, []).append(w)
sets = list(best)
m = cp_model.CpModel()
x = [m.NewBoolVar('') for _ in sets]
for ch in K:
    m.AddExactlyOne(x[i] for i, s in enumerate(sets) if ch in s)
m.Minimize(sum(x))
sol = cp_model.CpSolver(); sol.parameters.num_workers = 8; sol.parameters.max_time_in_seconds = 600
st = sol.Solve(m)
print('status', sol.StatusName(st), 'min words', int(sol.ObjectiveValue()), f'{sol.WallTime():.1f}s', len(sets), 'kana sets')
k = int(sol.ObjectiveValue())
def show(idx): return ' / '.join(f"{best[sets[i]][0]['w']}({best[sets[i]][0]['r']})" for i in idx)
print(show([i for i in range(len(sets)) if sol.Value(x[i])]))
if lim:
    m2 = cp_model.CpModel(); y = [m2.NewBoolVar('') for _ in sets]
    for ch in K: m2.AddExactlyOne(y[i] for i, s in enumerate(sets) if ch in s)
    m2.Add(sum(y) == k)
    class CB(cp_model.CpSolverSolutionCallback):
        def __init__(s): super().__init__(); s.n = 0
        def on_solution_callback(s):
            s.n += 1
            print(s.n, show([i for i in range(len(sets)) if s.Value(y[i])]), flush=True)
            if s.n >= lim: s.StopSearch()
    s2 = cp_model.CpSolver(); s2.parameters.enumerate_all_solutions = True; s2.parameters.max_time_in_seconds = 600
    cb = CB(); r = s2.Solve(m2, cb)
    print('enumeration status', s2.StatusName(r), 'found', cb.n)
