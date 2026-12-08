# いろは歌工房 / iroha-lab

現代かな46字（あ〜ん、ゐ・ゑ なし、を あり）を**一度ずつ使い切る文（完全パングラム＝新しいいろは歌）**について、

1. 実在の辞書（JMdict 常用語）で**何通り作れるのか**を見積もり、
2. **最少で何語**で作れるかを最適性の証明付きで求め、
3. それを使って、**作っている途中で「もう完成できない」状態を即座に知らせる作歌支援ツール**を作った。

*English summary.* Perfect kana pangrams (a modern *iroha* poem: every one of the 46 kana exactly once) from a real
dictionary (JMdict common words). The number of such word sets is estimated at 1.23×10²⁸ (nouns + particles) and
4.12×10²⁹ (all parts of speech) with an importance-sampling estimator validated against exact counts; the minimum is
**9 words**, proved optimal with CP-SAT. The browser tool checks after every keystroke whether the remaining kana can
still be covered exactly by dictionary words, and shows where it gets stuck. Details: `REPORT.md`.

- 遊ぶ: `web/dist/index.html` をブラウザで開く（単一ファイル・オフライン可）
- 詳細な結果: `REPORT.md`
- パズル「いろは詰め」: `web/dist/tsume.html`

## ツールでできること

- かなで詩を打つと、右の「活字ケース」（五十音表）から使った字が抜けていく。重なった字は朱の丸。
- 残りの字を**辞書の言葉でぴったり埋め切れるか**を毎打鍵ごとに厳密判定（完全被覆の探索）。
  - 埋められる → 「まだ完成できます」＋具体的な埋め方の例（タップで原稿に追加）
  - 埋められない → どの字で詰んだか（例:「ぬ」を使える言葉がもうない）を朱で表示
- 残りの字をタップすると、その字を含む言葉の一覧。**使うと詰む言葉は取り消し線**で区別される。
- 濁点・小書きは清音扱い（が＝か、ゃ＝や）。漢字とーは数えない。
- 動詞・形容詞の活用形（ねむれぬ、さまよえば、とけて…）も判定に使う。

## いろは詰め（パズル）

46字パングラムから2〜3語を伏せ、残った字を「枠の長さの言葉」に分けるパズル。**答えが一つ**であることを、
全辞書形（16,812 読み）に対して保証している（生成: 枝刈り探索、検証: 別実装の総当たり `test/tsume.test.js`）。
3段階×150問で、日付ごとに今日の問題が変わる。タップで字を置き、間違えると合っている枠だけ緑になる。
再生成: `node tools/gen_tsume.js 150 7 > web/tsume.json && npm run build`

## 構成

```
src/iroha.js         正規化・46字ビットマスク・完全被覆ソルバ（Node/ブラウザ共通）
src/count.cpp        厳密な数え上げ（希少字ピボットのメモ化DP）
src/estimate.cpp     全46字の総数推定（Knuth 型ランダム降下＋末尾厳密計算＋語長による重要度サンプリング）
src/minwords.cpp     最少語数の自作分枝限定（6語不可能の証明に使用）
tools/minwords_cpsat.py, tools/natural9.py   CP-SAT による最少語数・最頻出語での最少解
tools/build_lexicon.py   JMdict → data/lexicon.json
tools/draft.js, tools/phrases.js, web/phrases.txt   作歌補助（人が書いた句の組合せ探索）
web/                 UI（template.html, app.js, worker.js, examples.json）→ web/dist/
test/solver.test.js  単体テスト（C++ 厳密計数との突き合わせを含む）
tools/e2e.mjs        Playwright による実ブラウザ確認（デスクトップ/ライト・モバイル/ダーク）
```

## 再現

```sh
python3 -I tools/build_lexicon.py data/raw/JMdict_e.gz data/lexicon.json   # JMdict_e.gz は edrdg.org から
./tools/run_analysis.sh            # 数え上げ・推定 → results/counts.txt
.venv/bin/python tools/minwords_cpsat.py data/lexicon.json all   # 要 ortools（.venv は conda で作成）
npm test && npm run build && npm run e2e
```

## 作成について
この研究は、Claude Code（Anthropic の Claude）が自律的に設計・実装・検証しました。

## ライセンス
- コード: MIT（`LICENSE`）。
- 辞書から作ったデータ（`data/lexicon.json`、`data/masks_*.txt`、`web/examples.json`、`web/tsume.json`、それらを含む `web/dist/`）:
  JMdict（© Electronic Dictionary Research and Development Group）に基づき、
  [EDRDG のライセンス](https://www.edrdg.org/edrdg/licence.html)に従って CC BY-SA 4.0 で配布します。
