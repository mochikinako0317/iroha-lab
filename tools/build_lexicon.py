"""JMdict_e.gz -> data/lexicon.json
All 'common' JMdict entries (any POS) whose reading, after iroha normalization
(dakuten/handakuten removed, small kana -> large, katakana -> hiragana), uses each
of the modern 46 kana at most once. Words containing ー or non-46 kana are dropped.
Usage: python3 -I tools/build_lexicon.py data/raw/JMdict_e.gz data/lexicon.json"""
import gzip, json, sys, re
import xml.etree.ElementTree as ET

KANA46 = 'あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわをん'
NORM = {}
for a, b in zip('がぎぐげござじずぜぞだぢづでどばびぶべぼぱぴぷぺぽゔぁぃぅぇぉっゃゅょゎゕゖ',
                'かきくけこさしすせそたちつてとはひふへほはひふへほうあいうえおつやゆよわかけ'):
    NORM[a] = b

def to_hira(s):
    return ''.join(chr(ord(c) - 0x60) if 'ァ' <= c <= 'ヶ' else c for c in s)

def norm(reading):
    out = []
    for c in to_hira(reading):
        c = NORM.get(c, c)
        if c not in KANA46: return None
        out.append(c)
    return ''.join(out)


ROWS = {'う': 'わいうえお', 'く': 'かきくけこ', 'ぐ': 'がぎぐげご', 'す': 'さしすせそ', 'つ': 'たちつてと',
        'ぬ': 'なにぬねの', 'ぶ': 'ばびぶべぼ', 'む': 'まみむめも', 'る': 'らりるれろ'}
ONBIN = {'う': 'っ', 'つ': 'っ', 'る': 'っ', 'く': 'い', 'ぐ': 'い', 'す': 'し', 'ぬ': 'ん', 'ぶ': 'ん', 'む': 'ん'}

def conjugate(reb, pos):
    """Common inflected forms of a verb / i-adjective reading (hiragana). [] if not inflectable here."""
    r = to_hira(reb); p = ' '.join(pos); out = []
    if 'Godan verb' in p and r and r[-1] in ROWS:
        row = ROWS[r[-1]]; st = r[:-1]
        a, i, e, o = row[0], row[1], row[3], row[4]
        if 'irregular' not in p:  # ある has no あらない
            out += [st + a + 'ない', st + a + 'ず', st + a + 'ぬ']
        out += [st + i, st + e + 'ば', st + e, st + o + 'う', st + e + 'る', st + e + 'ない', st + e + 'ぬ']  # + potential
        if 'special class' in p and 'Iku' in p: ob = 'っ'
        elif 'special class' in p: ob = None  # 問う → 問うて
        else: ob = ONBIN[r[-1]]
        if ob:
            voiced = r[-1] in 'ぐぬぶむ'
            out += [st + ob + ('で' if voiced else 'て'), st + ob + ('だ' if voiced else 'た')]
    elif 'Ichidan verb' in p and r.endswith('る'):
        st = r[:-1]
        out += [st, st + 'て', st + 'た', st + 'ない', st + 'ず', st + 'ぬ', st + 'れば', st + 'ろ', st + 'よう']
    elif 'suru verb' in p and r.endswith('する'):
        st = r[:-2]
        out += [st + 'し', st + 'して', st + 'した', st + 'せず', st + 'しない', st + 'すれば', st + 'せよ']
    elif p.startswith('adjective (keiyoushi)') and r.endswith('い'):
        st = 'よ' if 'yoi/ii' in p else r[:-1]
        out += [st + 'く', st + 'くて', st + 'かった', st + 'ければ', st + 'さ', st + 'き', st + 'し']
    return out

def score(pris):
    nf = [int(p[2:]) for p in pris if p.startswith('nf')]
    if nf: return min(nf)
    if any(p in ('news1', 'ichi1') for p in pris): return 49
    if any(p in ('spec1', 'gai1', 'news2', 'ichi2', 'spec2', 'gai2') for p in pris): return 55
    return None

def poscat(pos):
    for p in pos:
        if p == 'particle': return 'prt'
        if 'verb' in p and ('Godan' in p or 'Ichidan' in p or 'suru verb - included' in p or 'Kuru' in p or 'irregular' in p): return 'v'
        if p.startswith('adjective (keiyoushi)'): return 'adj'
        if p.startswith('adjectival nouns') or p.startswith('pre-noun') or p.startswith('noun or verb acting prenominally'): return 'adjn'
        if p.startswith('adverb'): return 'adv'
        if p.startswith('noun') or p == 'pronoun': return 'n'
        if p == 'conjunction': return 'conj'
        if p.startswith('interjection'): return 'int'
        if p.startswith('auxiliary') or p == 'copula': return 'aux'
    return 'other'

src, dst = sys.argv[1], sys.argv[2]
out = {}
with gzip.open(src) as f:
    for ev, el in ET.iterparse(f, events=('end',)):
        if el.tag != 'entry': continue
        senses = el.findall('sense')
        pos = [p.text for p in senses[0].findall('pos')] if senses else []
        kel = el.findall('k_ele')
        kebs = [k.findtext('keb') for k in kel]
        uk = bool(senses) and any('usually written using kana' in (m.text or '') for m in senses[0].findall('misc'))
        gloss = (senses[0].findtext('gloss') or '') if senses else ''
        cat = poscat(pos)
        rels = el.findall('r_ele')
        any_rpri = any(r.find('re_pri') is not None for r in rels)
        for r in rels:
            reb = r.findtext('reb')
            if any_rpri and r.find('re_pri') is None: continue  # minor reading of a common word
            restr = [x.text for x in r.findall('re_restr')]
            kpri = [p.text for k in kel if not restr or k.findtext('keb') in restr for p in k.findall('ke_pri')][:4]
            sc = score([p.text for p in r.findall('re_pri')] + kpri)
            if sc is None: continue
            n = norm(reb)
            if not n or len(set(n)) != len(n): continue
            cands = [k for k in kebs if not restr or k in restr]
            surface = cands[0] if cands and not uk and r.find('re_nokanji') is None and cat != 'prt' else reb
            if re.search(r'[0-9０-９A-Za-zＡ-Ｚａ-ｚ]', surface): surface = reb
            key = (n, surface)
            if key not in out or out[key].get('f') or out[key]['s'] > sc:
                out[key] = {'k': n, 'r': reb, 'w': surface, 's': sc, 'p': cat, 'g': gloss}
            # inflected forms (flag f=1; excluded from the counting analyses, used by the tool)
            for form in conjugate(reb, pos):
                fn = norm(form)
                if not fn or len(set(fn)) != len(fn) or fn == n: continue
                fkey = (fn, form)
                if fkey not in out or (out[fkey].get('f') and out[fkey]['s'] > sc + 12):
                    out[fkey] = {'k': fn, 'r': form, 'w': form, 's': sc + 12, 'p': cat, 'g': gloss, 'f': 1, 'b': surface}
        el.clear()
words = sorted(out.values(), key=lambda x: (x['s'], x['k']))
json.dump(words, open(dst, 'w'), ensure_ascii=False, separators=(',', ':'))
from collections import Counter
print(sum(1 for w in words if w.get('f')), 'inflected forms;')
print(len(words), 'entries;', len({w['k'] for w in words}), 'distinct kana strings;',
      len({frozenset(w['k']) for w in words}), 'distinct kana sets')
print(Counter(w['p'] for w in words))
