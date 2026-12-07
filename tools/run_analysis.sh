#!/bin/sh
# Reproduce all numbers in REPORT.md from data/lexicon.json.
set -e
cd "$(dirname "$0")/.."
g++ -O2 -std=c++17 -o src/count src/count.cpp
g++ -O2 -std=c++17 -o src/estimate src/estimate.cpp
python3 -I tools/export_masks.py data/lexicon.json n,prt data/masks_nprt.txt
python3 -I tools/export_masks.py data/lexicon.json all data/masks_all.txt
{
echo "## exact vs estimate (first 30 kana, nouns+particles)"
./src/count data/masks_nprt.txt 1073741823
./src/estimate data/masks_nprt.txt 100000 14 1073741823 7 0.2
echo "## exact vs estimate (30 rarest kana, nouns+particles)"
M=$(python3 -I -c "
f=[0]*46
for l in open('data/masks_nprt.txt'):
  m=int(l.split()[0])
  for i in range(46):
    if m>>i&1: f[i]+=1
print(sum(1<<i for i in sorted(range(46),key=lambda i:f[i])[:30]))")
./src/count data/masks_nprt.txt $M
./src/estimate data/masks_nprt.txt 100000 14 $M 7 0.2
echo "## estimate, 46 kana"
echo "# nouns+particles"; ./src/estimate data/masks_nprt.txt 200000 14 all 11 0.2
echo "# all POS"; ./src/estimate data/masks_all.txt 200000 14 all 11 0.2
} > results/counts.txt 2>&1
cat results/counts.txt
