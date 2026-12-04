# 噬星級・異型恆星巨艦（Helios-Phage Star-Eater Dreadnought）3D 動態戰術展台

> 🌐 **線上即時 3D 互動展示（GitHub Pages）**：https://windfaller.github.io/alien-dreadnought-3d-gemini/  
> 🌍 **多語系介面（i18n）**：內建 **繁體中文 / English / 日本語 / 한국어 / 简体中文** 即時切換（亦支援 `?lang=zh-TW|en|ja|ko|zh-CN` 網址參數）

以 **Blender 4.0** 模組化防沾黏程序建模與標準骨骼綁定（`ARM_HeliosPhage`），並結合 **Three.js（WebGL2 + ACES Filmic + UnrealBloom HDR）** 打造的超巨型（設定全長 `12.0 km`）科幻異型恆星戰艦互動展示網頁，完整呈現**往右高速巡航飛行（`+X →`）、雙層黑曜石鋸齒巨爪環與裂軌變形展開、恆星奇點虹吸與超巨炮轟擊**三階段連續演出。

| 恆星裂軌巨炮・往右毀滅轟擊（Three.js 即時渲染） | 雙層黑曜石巨爪環・變形展開（Three.js 即時渲染） |
| :---: | :---: |
| ![恆星裂軌巨炮轟擊](docs/preview_super_cannon.png) | ![巨爪環與裂軌展開](docs/preview_unfold.png) |

| Blender 4.0 Cycles 原畫致敬仰角算圖 | D 層驗收：線框拓撲檢視（22,276 Tris） |
| :---: | :---: |
| ![Cycles 原畫致敬仰角](renders/hero_reference_homage.png) | ![線框拓撲檢視](renders/04_wireframe.png) |

---

## 前期概念設計與防沾黏拆件藍圖

| 多視角工程三視圖（朝右側面／正面／背面／45° 主視角） | 往右飛行 → 變形展開 → 巨炮轟擊 分鏡表 |
| :---: | :---: |
| ![多視角工程設計藍圖](docs/concept_blueprint.jpg) | ![三階段動態分鏡](docs/transformation_storyboard.jpg) |

![四象限防沾黏模組拆件設定圖](docs/modular_parts.jpg)

---

## 核心結構與互動功能

- **6 組防沾黏獨立模組（`SHP_Dreadnought_*`）與標準骨架（`ARM_HeliosPhage`）**：
  1. **中央束縛微縮恆星爐心（`SolarCore` + `AstrolabeRings`）**：GLSL 沸騰日冕著色器 ＋ 3 層三軸正交高速自轉黃金戴森星盤環（含向內集能齒與發光約束球）。
  2. **雙層 8 支黑曜石鋸齒巨爪環（`ClawRings`）**：外弧鯊魚背鰭狀黑曜石尖刺、內凹槽發光熔金能量塊；巡航時收攏為流線矛頭，展開時向外綻放且零互穿。
  3. **行星尺度軸向主艦身（`AxialSpine`）**：開放式圓環戴森支架（側面 `100%` 無遮蔽透出恆星爐心）與數千點高密度暖金微縮城市舷窗發光貼圖。
  4. **上下分離式軸向裂軌超巨炮（`CannonRails`）**：展開時分離露出 18 組黃金磁軌加速線圈與電漿閃電；射擊瞬間執行 `-0.62 m` 重型液壓後座力回彈。
  5. **艦尾生化機械神經觸鬚與推進陣列（`SternTendrils`）**：7 具六角琥珀離子噴口 ＋ 12 條三節骨骼正弦波擺動生化機械觸鬚。
- **互動操作與快捷鍵**：
  - **模式切換**：`🎬 自動劇院循環` ／ `① 巡航飛行 →` ／ `② 變形／展開` ／ `⚡ 巨炮射擊 →`
  - **即時拉桿**：`機構展開度 (0%–100%)`、`往右推進速度 (0.0x–3.0x)`
  - **5 組戰術攝影機視角**：朝右動態主視角、原畫致敬仰角、恆星爐心特寫、裂軌巨炮膛口、艦尾生化觸鬚
  - **音效與快捷鍵**：內建零外部依賴 **Web Audio API 科幻星艦合成音效**；按 `Space` 立即觸發巨炮轟擊、`H` 隱藏／顯示控制面板

---

## 專案架構與建置指令

```text
alien-dreadnought-3d-gemini/
├── blender/
│   ├── generate_textures.py           # 1024×1024 程序化黑曜石裝甲、法線、微縮城市發光窗與沸騰恆星貼圖
│   ├── build_dreadnought.py           # Blender 4.0 模組化建模、ARM_HeliosPhage 綁骨、360 幀動畫、TA 驗收與 Cycles 算圖
│   ├── export_web_glb.py              # 匯出零 blob: CSP 安全骨骼模型供 Three.js 使用
│   └── helios_phage_dreadnought.blend # 完整打包貼圖與動畫之 Blender 4.0 專案檔
├── public/models/
│   └── helios_phage_dreadnought.glb   # 骨骼綁定 3D 模型（22,276 Tris）
├── src/
│   ├── main.js                        # Three.js 主引擎、骨骼狀態機、ACES + Selective Bloom 與運鏡互動
│   ├── materials.js                   # 記憶體同步生成 PBR 裝甲與微縮城市發光窗 CanvasTexture 引擎
│   ├── vfxSystem.js                   # 深空星雲著色器、往右高速星流、恆星日冕、推進尾焰與向右超巨炮光束＋震波環
│   ├── soundEngine.js                 # Web Audio API 星艦低頻共鳴、變形液壓與巨炮轟鳴合成器
│   ├── i18n.js                        # 繁中／英／日／韓／簡中 5 語系字典
│   └── style.css                      # 黑曜石鎏金戰術玻璃擬態介面
├── docs/                              # 設計藍圖與實機預覽截圖
├── renders/                           # Blender Cycles 四視角＋線框驗收算圖
└── build_standalone.mjs               # 單一 HTML 完全離線打包腳本（內嵌 fflate Gzip GLB）
```

```bash
# 安裝前端依賴並啟動開發伺服器
npm install
npm run dev

# 建置 GitHub Pages 生產版本
npm run build

# 打包 100% 離線單一 HTML 檔案（產出 dist/helios_phage_dreadnought_standalone.html）
npm run standalone
```
