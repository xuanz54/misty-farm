# MISTY FARM · 雾隐田园

[![License: MIT](https://img.shields.io/badge/License-MIT-8fbf6a.svg)](LICENSE)

一款用 Three.js + TypeScript 纯代码打造的治愈系 3D 低多边形农场生活模拟游戏。没有外部模型、贴图与音频素材 —— 地形、建筑、作物、动物、角色、天气、音效与界面全部在浏览器里实时生成。

**在线试玩：<https://xuanz54.github.io/misty-farm/>**

![MISTY FARM · 雾隐田园 — 农场主画面](screenshots/farm.png)

## 实机画面

> 以下均为游戏真实运行截图（1280 × 800，无后期修图）。

<table>
  <tr>
    <td width="50%"><img src="screenshots/menu.png" alt="主菜单：3D 微缩农场背景与存档槽" /><br /><sub><b>主菜单</b> · 3D 微缩农场景观、3 个存档槽、设置与帮助</sub></td>
    <td width="50%"><img src="screenshots/creator.png" alt="角色创建：3D 实时预览与外观自定义" /><br /><sub><b>角色创建</b> · 实时 3D 预览，发型 / 帽子 / 配色 / 名字随机与自定义</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="screenshots/inventory.png" alt="背包面板：40 格背包 + 10 格快捷栏" /><br /><sub><b>背包</b> · 40 格背包 + 10 格快捷栏，点击移动/交换、右键吃食物</sub></td>
    <td width="50%"><img src="screenshots/crafting.png" alt="制作面板：烹饪 / 制作 / 熔炼" /><br /><sub><b>制作</b> · 烹饪、制作、熔炼三类配方，材料不足时给出缺料提示</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="screenshots/shipping.png" alt="出货箱：勾选物品一键出货" /><br /><sub><b>出货箱</b> · 逐格或一键卖出，每日结算与累计收入</sub></td>
    <td width="50%"><img src="screenshots/carpenter.png" alt="木语工坊：建筑升级与装饰购买" /><br /><sub><b>木语工坊</b> · 农田扩建、住宅升级、温室修复、新鸡舍/畜棚与装饰</sub></td>
  </tr>
</table>

## 界面与视觉

- **田园手账之书（Botanical Almanac）**：暖纸底 + 深林绿玻璃 HUD，陶土橙与蜂蜜金点缀；三色织带作为纸张与弹窗的顶部收边。
- **字体**：标题 Cormorant Garamond + Noto Serif SC，正文 Manrope，全部通过 `@fontsource-variable` 本地打包，无外部字体请求。
- **图标**：`src/ui/icons.ts` 提供统一的 24×24 线性 SVG 图标（背包、商店、工具、鱼类、设置开关等）；物品、货币与鱼获 emoji 保留为手绘插画风。
- **HUD**：日期 + 时段徽标 + 昼夜进度条 + 金币；右上 Buff / FPS / 菜单；右下体力 / 水壶 / 工具等级；底部 10 格快捷栏与键位提示。
- **面板与反馈**：背包、储物箱、商店、制作、对话、目标、地图与设置全部重绘；Toast 带语义图标与 3.2 秒进度线；音量滑块、画质下拉与 FPS 开关即时生效并持久化。
- **响应式与可访问性**：≤860px 双栏改单栏，≤720px 精简 HUD 与触控友好快捷栏；键盘 `:focus-visible` 高亮，尊重 `prefers-reduced-motion`。

## 玩法内容

| 模块 | 说明 |
| --- | --- |
| **地图** | 原创 3D 低多边形世界：农场、小镇、森林、湖泊与河流、海滩、丘陵与 3 层矿洞；主菜单背景为独立的 3D 微缩农场景观 |
| **角色** | 自定义外观（肤色、发色、发型、帽子、衣服配色），带真实肢体行走/奔跑/挥动工具动画 |
| **昼夜与天气** | 实时昼夜循环、四季与天气（晴 / 阴 / 雨 / 雪等）、光照与天空随时间和季节变化 |
| **农事** | 10 种作物，每种 5 个生长阶段；开垦、播种、浇水、除草、清石、清枝、收获；天气与季节影响生长 |
| **钓鱼** | 湖泊、河流、海滩与矿洞水域共 13 种鱼；抛竿、等待、咬钩与实时收线小游戏，鱼获受天气/季节/时段影响 |
| **养殖** | 鸡、鸭、奶牛、绵羊、山羊；喂食、抚摸、收集产出、跨天成长，可领养新动物并升级容量 |
| **采矿与熔炼** | 3 层矿洞（可逐层解锁），铜/铁/金矿与宝石，矿石熔炼成金属锭 |
| **制作** | 烹饪 6 种料理、工具与建材制作、矿石熔炼；烤箱/熔炉配方随进度解锁 |
| **工具升级** | 铜 / 铁 / 金三档路线，可用材料自行打造，或在铁匠铺花金币升级 |
| **建筑** | 农田扩建至 16×16、住宅升级 Lv2（提升体力上限）、温室修复、新鸡舍 ×2、新畜棚 ×2；真实 3D 模型 + 选址预览 + 材料消耗 |
| **NPC 与好感** | 8 位原创 NPC，各有日程、对话、送礼偏好、委托任务与好感度 |
| **经济** | 6 家商店（杂货铺、鱼具店、酒馆、铁匠铺、木语工坊、动物商店）、出货箱、20 格储物箱、40 格背包 + 10 格快捷栏 |
| **目标与地图** | 目标面板（J）追踪并领取奖励，M 打开小地图 |
| **存档** | 3 个 localStorage 存档槽，自动保存 + 手动保存，设置独立持久化 |
| **音效** | 100% Web Audio API 实时合成：脚步、挥动、水声、鸟鸣、环境音与界面音效，主/音乐/环境/音效四路音量独立调节 |

### 操作与快捷键

| 操作 | 作用 |
| --- | --- |
| `W` `A` `S` `D` | 移动 |
| `Shift` | 奔跑 |
| 鼠标左键 | 交互 / 使用当前物品（开垦、浇水、播种、收获、挥镐等） |
| 鼠标右键 / `Q` | 吃掉当前选中的食物 |
| `E` | 交互（商店、NPC、箱子、出货箱、睡觉、矿洞入口等） |
| `I` | 背包 |
| `B` | 制作（烹饪 / 制作 / 熔炼） |
| `J` | 目标 |
| `M` | 地图 |
| `1` – `9` / `0` | 选择快捷栏 1–10 格 |
| 鼠标滚轮 | 循环切换快捷栏 |
| `R` | 旋转建筑/装饰的放置预览 |
| `H` | 帮助 |
| `Esc` | 暂停 / 关闭当前面板 |

## 快速开始

```bash
npm install
npm run dev      # http://localhost:5173
```

```bash
npm run build    # 类型检查 + 构建到 docs/（GitHub Pages 直接托管该目录）
npm run preview  # http://localhost:4173 本地预览生产构建
npm run typecheck
```

需要支持 WebGL 2 与 Web Audio 的现代浏览器（Chrome / Edge / Safari / Firefox）。

> **关于图标**：项目不提供任何 favicon 链接或图标文件（与 AURELIA 潮汐屿一致）。部署在 GitHub Pages 时，浏览器会自动回退使用 `https://xuanz54.github.io/favicon.ico`；本地开发时则显示浏览器默认图标。

## 项目结构

```
├─ index.html                 页面骨架与启动屏
├─ vite.config.ts             相对路径 base + 构建输出到 docs/
├─ public/.nojekyll           GitHub Pages 跳过 Jekyll
├─ LICENSE                    MIT License
├─ screenshots/               README 使用的实机截图
├─ docs/                      npm run build 产物，GitHub Pages 直接托管
└─ src/
   ├─ main.ts                 启动编排、音频解锁、菜单背景与游戏挂载
   ├─ core/                   类型定义与通用工具
   ├─ data/                   作物、鱼、物品、NPC、食谱、动物、目标数据
   ├─ engine/                 输入、物理（Rapier）、存档、Web Audio 合成
   ├─ game/                   核心玩法：Game、农事、钓鱼、采矿、养殖、NPC、背包
   ├─ ui/                     菜单 / HUD / 全部面板、SVG 图标与界面样式
   └─ world/                  Three.js 世界：地形、天空、地图与全部程序化 3D 模型
```

## 部署到 GitHub Pages

1. 将代码推送到 GitHub 仓库的 `main` 分支；
2. 在仓库 **Settings → Pages** 中选择 **Deploy from a branch** → `main` 分支的 `/docs` 目录；
3. 保存后访问 `https://<用户名>.github.io/misty-farm/`。

## License

[MIT](LICENSE)
