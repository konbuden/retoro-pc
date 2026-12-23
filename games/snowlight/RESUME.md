# 喫茶店前20秒 — 再開メモ

ローカル作業ブランチ：`feature/snowlight-immersion-v3`。リモート保存先は既存ドラフトPR #5のhead `feature/snowlight-realism`（fast-forward保存）。両者を区別し、公開用ソースブランチへは反映しない。基準は比較用第2版 `46f6f3d`。公開用ブランチは変更しない。表示・移動・地図は喫茶店前 `x [-7.8,4] / z [24.3,44.7]` に限定している。

## 引き継いだ成果

- `scripts/build_hero_cafe.py` と途中のBlenderモデルを引き継ぎ、約45万三角形から70,941三角形・約8.3MBのGLBへ整理。編集用 `.blend` はローカル保持してGit対象外。
- GLBの書き出しで失われていた材質色を修正。頂点カラーのAOは平均0.703。窓枠、家具、壁が異なる奥行きに存在する。
- `cafe-ground.js` は喫茶店前だけの連続した高さ場。画面の形状、目線の高さ、足音の材質判定が同じ関数を使う。
- 濡れた轍には実際の喫茶店を映す小さな平面反射。軽量モードでも低解像度で維持。
- `audio.js` は新雪10音・濡れた雪8音のCC0実録音。停止・一時停止時の音の解除と録画用の音声ストリームを備える。

## 比較と検証

- `review/baseline/` は `git archive 46f6f3d:games/snowlight` から作成した比較用コード。`review/` 全体はGit対象外。
- `scripts/capture_cafe_review.cjs`：同一20秒ルート＋2秒の終点保持を収録。実際のCanvasとWeb Audio出力を使う。基準 `46f6f3d` にも共通の軽量マット面照明・窓シェーダー・喫茶店背景切出し・霧を適用して条件を揃えている。公開版そのものの録画や手動操作性能の証拠とは区別する。
- `games/snowlight/review/index.html`：保存した比較録画、自由操作版へのリンク、音量と間隔を揃えたA/B足音、参考動画の時刻と観察。MP4（H.264/AAC VFR）を優先し、WebMを予備にする。完成した録画・2つの計測JSON・A/B音源・操作確認結果だけを保存し、参考動画は含めない。
- 実録音の原本はローカルに保持。ゲーム用には2つのWAVアトラスと由来メタデータ、比較用には派生したA/B試聴音源を保存する。

確認コマンド（ルートで実行）：

```sh
node tests/snowlight-core.mjs
node tests/snowlight-assets.mjs
node tests/snowlight-cafe.mjs
node tests/snowlight-audio.cjs
node tests/snowlight-render.cjs
node tests/snowlight-quality.cjs
node tests/snowlight-visibility.mjs
node tests/snowlight-cafe-browser.cjs
```

## 最終確認と未達項目

- 最終録画：旧版1039.9ms／0.96FPS・20姿勢・16実映像フレーム、新版1644.1ms／0.61FPS・15姿勢・11実映像フレーム。WebM原本の映像終了は旧18.362秒／新18.954秒、音声終了は旧21.952秒／新21.891秒。MP4は時刻基準の調整でトラックの表示長が少し異なる。
- 約22秒の音付きファイルは保存できたが、低FPSで飛びや静止があり、**完全な連続20秒や滑らかな操作の達成とはしない**。さらに遅かった初期記録は作業用の `review/archive/` などに残す。
- PC機能確認：Linux／Chromium／SwiftShaderで歩行・停止・窓寄り・横見・振り返りが反応した。描画間隔中央値1317ms／フレームで滑らかさは未達。物理GPUは使えていない。範囲限定後には640×400で起動し、hero/PBR素材の読み込みエラー0・喫茶店1地点・限定bounds・近辺SVG地図・リセットまで確認。`games/snowlight/review/operation-checks/final-scope-smoke.json` も保存対象。
- 390×844と1024×768のChromeタッチエミュレーションで、歩行と見回しの同時入力を確認。物理iPhone／iPadのSafariは未確認。
- 低FPS録画は1フレームの大きな移動でも足音1回で歩数が間引かれるため、歩調・接地同期の合格根拠にはしない。音声fixtureの再生／停止確認と、自由操作の入力機能確認、録画結果を区別する。
- 音声を主観的に聴けないモデル環境なので、A/B音を人が聴き分けられたとは主張しない。試聴ファイルと答えを保存する。
- 保存した比較ページはMP4の再生、2本の同期再生・シーク、片方だけの音声選択、映像非表示、A/B音源の読み込みを確認済み。`games/snowlight/review/viewer-check.json` に結果を保存した。

プレビューはポート3000、`/games/snowlight/`。正式な比較ページは `/games/snowlight/review/`。ルートの `review/` は基準コード・収録原本・作業用ビューアーで、完成した一部成果だけをゲーム側へコピーして保存している。サーバーはリポジトリルートを配信する。詳細は [REVIEW.md](REVIEW.md)。

再収録する場合は、ルートに `review/baseline/` を作り、`git archive 46f6f3d:games/snowlight` の内容をそこへ展開してから `node scripts/capture_cafe_review.cjs` を実行する。録画スクリプトの出力先は作業用 `review/` で、保存済みの比較を自動では上書きしない。MP4化やゲーム側へのコピーは、実測値と失敗条件を確認してから行う。

**次回は物理GPUでの性能確認と、この区間の最適化から再開する。** 比較条件を保って録画を取り直し、窓前で停止・横移動・振り返りを確認する。街全体へは広げず、利用者がこの20秒を実際に歩いて納得するまで、この区間を改善する。公開版と公開用ソースブランチは変更しない。
