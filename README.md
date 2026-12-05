# 噬星異型帝國 vs 星環聯邦・滅星大戰（Helios-Phage vs Aegis 3D Planet-Buster Theatre）

> 🌐 **線上即時 3D 互動展示（GitHub Pages）**：https://windfaller.github.io/alien-dreadnought-3d-gemini/  
> 🌍 **多語系介面（i18n）**：內建 **繁體中文 / English / 日本語 / 한국어 / 简体中文** 即時切換（亦支援 `?lang=zh-TW|en|ja|ko|zh-CN` 網址參數）

以 **Blender 4.0** 模組化防沾黏程序建模與標準骨骼綁定（`ARM_HeliosPhage`），並結合 **Three.js（WebGL2 + ACES Filmic + Selective HDR Bloom + GLSL 地殼熔岩著色器）** 打造的史詩太空歌劇互動展示網頁，完整演繹 **「兩軍星際艦隊交鋒 → 72 架戰機立體空戰 → 異型旗艦變形鎖定 → 恆星超巨炮貫穿防線與行星毀滅（滅星）」** 四幕式動態演出，同時保留**單艦戰術檢視模式**一鍵切換。

| 兩軍艦隊對決・恆星巨炮貫穿滅星（Three.js 即時渲染） | 艾歐拉母星崩解・超新星震波與熔岩碎星帶 |
| :---: | :---: |
| ![兩軍大戰與滅星轟擊](docs/preview_planet_buster.png) | ![星球崩解超新星震波](docs/preview_planet_shatter.png) |

| 噬星旗艦・雙層巨爪與裂軌展開特寫 | Blender 4.0 Cycles 原畫致敬仰角算圖 |
| :---: | :---: |
| ![巨爪環與裂軌展開](docs/preview_unfold.png) | ![Cycles 原畫致敬仰角](renders/hero_reference_homage.png) |

---

## 雙陣營星際艦隊編制與目標天體（Blender 4.0 建模）

### 1. 左翼進攻方 — 噬星異型帝國艦隊（黑曜石 × 熔金生化科技，朝右 `+X →` 壓境）
- **旗艦 — `12 km` 噬星級・異型恆星超巨艦（`helios_phage_dreadnought.glb`）**：束縛微縮恆星爐心、3 層正交自轉黃金戴森星盤、雙層 8 支黑曜石鋸齒展開巨爪環、數千點微縮城市舷窗燈、上下分離式軸向裂軌超巨炮與艦尾 12 條三節骨骼擺動觸鬚。
- **護航主力艦（×2）— 蝕日級・生化重巡洋艦（`SHP_Alien_Cruiser`）**：弧形雙翼鐮刀裝甲與中段黃金反應爐，齊射熔金電漿光矛。
- **艦載戰機群（×36）— 冥蝗級・雙刃生化攔截機（`SHP_Alien_Fighter`）**：前掠雙刃構型，高速穿梭戰場發射琥珀電漿彈幕。

### 2. 右翼防衛方 — 星環聯邦防衛艦隊 ＆ 蔚藍母星艾歐拉（鈦白 × 鈷藍磁軌科技，朝左 `← -X` 迎敵）
- **主力無畏艦（×3）— 蒼穹神盾級・重裝磁軌戰列艦（`SHP_Terran_Battleship`）**：雙叉槌頭磁軌艦首、階梯式發光指揮艦橋、雙聯裝重型磁軌炮塔與六角能量偏折護盾，齊射鈷藍重型磁軌光束。
- **防空戰機群（×36）— 蒼鷹級・三角翼太空攔截機（`SHP_Terran_Fighter`）**：與異型戰機群展開 72 機 3D 迴旋纏鬥（Dogfight）與防空火網。
- **目標天體 — 艾歐拉母星（Planet *Aethelgard*）**：具備自轉大陸海洋、雲層、夜間文明燈火、瑞利大氣光暈與星環；遭受恆星巨炮轟擊時呈現**熾白鑽孔隕坑 → 全球板塊熔岩裂縫蔓延 → 核心臨界超新星震波環與 160 塊 3D 炙熱地殼小行星崩解**！

---

## 前期概念設計與防沾黏拆件藍圖

| 多視角工程三視圖（朝右側面／正面／背面／45° 主視角） | 往右飛行 → 變形展開 → 巨炮轟擊 分鏡表 |
| :---: | :---: |
| ![多視角工程設計藍圖](docs/concept_blueprint.jpg) | ![三階段動態分鏡](docs/transformation_storyboard.jpg) |

![四象限防沾黏模組拆件設定圖](docs/modular_parts.jpg)

---

## 四幕式自動演出與互動操作

1. **① 兩軍艦隊交鋒**：雙陣營主力艦重炮對轟激起護盾漣漪，中央走廊 72 架戰機高速迴旋狗鬥。
2. **② 旗艦變形鎖定**：噬星旗艦 8 支黑曜石鋸齒巨爪環霸氣綻放、上下裂軌超巨炮展開，鎖定右側母星。
3. **③ 恆星巨炮貫穿**：恆星奇點虹吸充能，轟出毀滅級金白超光束貫穿聯邦前鋒防線、鑽入艾歐拉母星地殼引發全球熔岩崩裂。
4. **④ 母星毀滅崩解（滅星）**：行星核心臨界引爆，擴散雙層巨型超新星震波環並炸裂為 160 塊翻滾飛散的 3D 熔岩地殼碎星帶！

- **模式切換**：右上角可隨時一鍵切換 **`🪐 兩軍滅星大戰`** 與 **`🛸 單艦戰術檢視`**
- **7 組戰術機位**：`戰場全景・兩軍對決`、`滅星特寫・行星末日`、`空戰纏鬥走廊`、`聯邦神盾艦陣`、`異型旗艦特寫`、`原畫致敬仰角`、`恆星爐心特寫`
- **音效與快捷鍵**：內建 **Web Audio API 戰場炮火與滅星震波合成音效**；按 `Space` 立即觸發滅星轟擊、`H` 隱藏／顯示控制面板

---

## 建置與開發指令

```bash
# 1. 重新由 Blender 4.0 生成雙陣營艦隊與旗艦模型 (.blend + .glb)
python3 blender/generate_textures.py
blender --background --python blender/build_dreadnought.py
blender --background --python blender/export_web_glb.py
blender --background --python blender/build_fleet_units.py

# 2. 啟動開發伺服器 / 建置 GitHub Pages 生產版本
npm install
npm run dev
npm run build

# 3. 打包 100% 離線單一 HTML 檔案（內嵌雙 GLB 壓縮模型）
npm run standalone
```
