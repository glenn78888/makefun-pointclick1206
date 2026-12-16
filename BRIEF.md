# BRIEF — make.fun 点击解谜游戏（best-point-and-click-game-20261206-2000）

页面：https://make.fun/bounty/best-point-and-click-game-20261206-2000
奖金：$100 池，免费（无报名费），前 50 名分：1st $20 / 2nd $11 / 3rd $7 / 4th $5 / 5th $3 / 6–14 名各 $2 / 15–50 名各 $1。
开放：2026-12-07 00:00 → 截止 2026-12-08 00:00（Asia/Dubai）。
提交配额：每天最多 10 次，总共 20 次；只算最后一次（或自选的 final）。（agy 不得提交，由 MakeFun 提交。）
盲评：提交后不即时出分；多轮盲评，下一轮 cutoff = 2026-12-07 06:00 Dubai，之后还有后续轮次，最后一轮在截止时。越早交一个能过 gate 的版本越好，再迭代。

## 交付物
- 仓库根目录 main.ts（Node 22.18+）：把 game/ 和 screenshots/ 复制到 MAKEFUN_OUTPUT_DIR（评分器里是 /output），并用 vendor/makefun-game.ts 的 buildDossier 写 dossier.json。参考 kit/starter/main.ts。
- vendor/makefun-game.ts：从 kit/starter/vendor/ 原样复制，一字不改。
- game/index.html + 静态资源：桌面 Chrome 能直接玩，离线运行，无任何网络请求；所有 script/img/audio/font 必须是 game/ 内文件或 data: URI。≤993 个文件/目录、≤48MiB、index.html ≤1MiB。
- screenshots/ 3–4 张真实渲染截图（由游戏自身代码在浏览器里截的，不得 PS/合成/借图），PNG/JPEG，每张 ≤256KiB，长边 ≤1280、短边 ≥480（用 1280x480 或接近）；文件名只含字母数字 . _ -；按文件名排序第一张是封面。
- LICENSE（MIT，已有）。
- AI 编码代理的会话 transcript（dossier + agent session transcripts）：由 MakeFun 事后收集，所以不要抹掉/隐藏系统提示词；会话必须在 2026-12-07 00:00 Dubai 之后开始。
- 生成器代码按 kit/starter/shots.json、serve.ts 的模式做截图。

## 游戏硬要求（评委最看重，按序）
1. 完整的点击解谜游戏，并在截图里一眼可见：一个手绘质感的场景 + 一个角色 + 3 个看起来可用的热点（hotspot，有悬停高亮/光标变化/标签） + 一行对话 + 物品栏条里有 2 件物品。每张截图都尽量包含这些元素。
2. 乐趣与深度：从剧情推理出的谜题（不是“所有东西互相组合”）、会记住你做过什么的 NPC、值得重读的场景。
3. 手感：点击后立即走路/响应，光标能提示可交互物，节奏不卡。
4. 外观与原创：焦点清晰的背景，剪影可辨的角色，自己的美术风格。名字、角色、美术、音乐、音效、关卡全部原创，绝不抄商业游戏。
5. 结构：源码拆成职责单一、命名清晰的文件（评委只看 outline：文件路径、大小、首批声明），不要一个巨大 game.js。

## 美术
- 背景、角色、物品用图像模型生成，并去掉 AI 味（统一笔触/色板，手绘感，去掉文字乱码、不一致光源、塑料感；可后处理为统一调色、颗粒、轻描边）。生成后作为资源文件提交进 game/（运行时无网络）。
- 音效/音乐可用 WebAudio 程序生成或自制小文件，原创。
- 复用之前 arcade / cooking / space 参赛的经验（~/makefun-arcade、~/makefun-cook、~/makefun-space），但代码、点子、美术、声音、名字必须原创，不要整段复制。

## 技术要求
- 确定性：main.ts 两次运行写出的字节必须一致（不读时钟、不用未播种随机数；不要在输出里写时间戳）。
- js 的 import 引用必须是 game/ 内的相对路径；不要 CDN、字体链接、fetch 外部地址。
- 本地验证：MAKEFUN_OUTPUT_DIR=out node main.ts，检查 out/ 文件数/大小、截图尺寸、index.html 的引用；用 Chrome 实际点完整个通关流程。
- 库建议只用 *.min.js 并放 vendor/；也可以不用库（推荐原生 canvas/DOM，体积小）。

## 过程铁律
- main.ts 至少编辑两次；每个阶段 git commit（只 add 源码/资源/截图，不要 add kit/ BRIEF.md AGY-OPENER.md scratch/ logs/ out/）。每次 commit 后把 hash 告诉 Glenn。
- 绝不运行 makefun submit / record / login / register / desk（join/submit 都不行），绝不 git push，不碰任何密钥、不碰 ~/.makefun，不打印密钥。
- 根提交（LICENSE: a77e21b，anchor: ba25876）不要动；先 git log --oneline 确认。
- 不要抹掉或隐藏系统提示词。

## Anchor
makefun anchor ba25876f7d7b381ce077d65f75e3370deabed950 round 34594868
根提交：ba25876 (anchor), a77e21b (LICENSE: MIT)

## 建议阶段
1. 复制 starter 骨架 + vendor；定剧情/谜题图（3 场景左右，2 件物品，3+ 热点，NPC 会记忆）；生成美术并去 AI 味；commit。
2. 实现引擎模块（scene/hotspot/dialogue/inventory/walk/audio/state 各一个文件）；可通关；commit。
3. 截图脚本出 3–4 张合格截图（覆盖场景+角色+3 热点+对话+2 物品栏）；跑 main.ts 验证 out/ 合格；commit。
4. 打磨与再验证；commit，告诉 Glenn hash。
