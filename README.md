# The Cloudlings

一個喺雲上面嘅小鎮佈置遊戲。揀一位 Cloudling，起屋、擺家具，等更多鄰居飄嚟住。

- 343 件家具（好多係真實設計師作品），自由擺放、旋轉、疊放、掛牆、吊天花
- 17 款建築，34 位唔同款嘅居民
- 日夜變化、居民願望、明信片影相、自由創作模式

## 點玩

下載 `index.html`，用瀏覽器打開就得，唔使安裝，亦唔使上網。進度存喺瀏覽器，可以喺「設定」匯出備份。

## 開發

```
npm install
npm run build
```

會將 `src/` 打包成單一個 `index.html`。

| 檔案 | 內容 |
|---|---|
| `src/main.js` | 遊戲主體、佈置、介面 |
| `src/state.js` | 存檔、經濟、願望、居民 |
| `src/engine.js` | 畫面、柔焦、日夜、燈光 |
| `src/chars.js`、`src/folk.js` | 主角同居民嘅畫法 |
| `src/catalog.js`、`src/cat_*.js` | 家具 |
| `src/buildings.js` | 建築 |

## 版權

The Cloudlings 角色同故事屬原作者所有。家具、設計師同品牌名稱屬各自擁有人，呢個係非商業嘅個人作品，同佢哋冇任何關係。
