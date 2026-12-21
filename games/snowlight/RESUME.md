# 喫茶店前20秒 — 再開メモ

作業ブランチ：`feature/snowlight-immersion-v3`。基準は比較用第2版 `46f6f3d`。公開用ブランチは変更しない。

## 引き継いだ成果

- `scripts/build_hero_cafe.py` と途中のBlenderモデルを引き継ぎ、約45万三角形から70,941三角形・約8.3MBのGLBへ整理。編集用 `.blend` はローカル保持してGit対象外。
- GLBの書き出しで失われていた材質色を修正。頂点カラーのAOは平均0.703。窓枠、家具、壁が異なる奥行きに存在する。
- `cafe-ground.js` は喫茶店前だけの連続した高さ場。画面の形状、目線の高さ、足音の材質判定が同じ関数を使う。
- 濡れた轍には実際の喫茶店を映す小さな平面反射。軽量モードでも低解像度で維持。
- `audio.js` は新雪10音・濡れた雪8音のCC0実録音。停止・一時停止時の音の解除と録画用の音声ストリームを備える。

## 比較と検証

- `review/baseline/` は `git archive 46f6f3d:games/snowlight` から作成した比較用コード。`review/` 全体はGit対象外。
- `scripts/capture_cafe_review.cjs`：同一カメラ軌跡で約20秒の映像と実際のWeb Audio出力を録画。操作性能の実測と区別して記載する。
- `review/index.html`：比較録画、自由操作版へのリンク、音量と間隔を揃えたA/B足音、参考動画の時刻と観察。
- 実録音の原本・試聴ファイルはローカルに保持。配布するのは使用する2つのWAVアトラスと由来メタデータ。

確認コマンド（ルートで実行）：

```sh
node tests/snowlight-core.mjs
node tests/snowlight-assets.mjs
node tests/snowlight-cafe.mjs
node tests/snowlight-audio.cjs
node tests/snowlight-render.cjs
```

プレビューはポート3000、`/games/snowlight/`。比較ページは `/review/`。サーバーはリポジトリルートを配信する。録画が未完成なら、先に録画を完成・再生確認する。次にPCの自由操作、iPhone/iPadのタッチエミュレーションを確認。物理iPhone/iPadは未確認と明記する。

街全体へ広げない。まず利用者がこの区間を実際に歩き、窓・足元・音に納得できるか確認する。
