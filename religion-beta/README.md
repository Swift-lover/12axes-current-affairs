# 宗教与政治 · 单轴测试版

基于 Swift-lover/12axes-current-affairs 的 8024fc4。静态入口和构建脚本都在 religion-beta 下，生成的 dist 不提交。

## 入口与恢复

Cloudflare Workers 以仓库根目录的 wrangler.jsonc 为入口，部署内容只有 religion-beta/dist。原版 React 入口 frontend/src/main.tsx 和原答题流程不参与这个构建。原有前端命令仍会运行完整版。切回原版时使用原前后端的构建和部署配置，或撤销新增文件的提交。旧版 Java 后端需要单独运行。

## 本地验证

在仓库根目录用 Node.js 22 或以上运行下列命令，先按前端锁文件安装构建依赖。

    npm ci --prefix frontend --include=dev --ignore-scripts

    node --test religion-beta/test.mjs

测试自动构建。在仓库根目录运行 python3 -m http.server 8080 --directory religion-beta/dist，在浏览器打开 http://localhost:8080/ 试答。单独重新构建可用 node religion-beta/build.mjs。不要直接打开 quiz.html，它是尚未填入数据的模板。

## 发布配置

请先核对仓库 LICENSE 和公开发布授权。Workers 的 Connect GitHub 选此仓库、对应分支，根目录保持仓库根目录。名称与配置一致，默认 12axes-current-affairs。Build command 留空，Deploy command 使用 npx wrangler deploy。配置中的 build.command 会生成静态文件。若改用 Pages，使用构建命令 npm ci --prefix frontend --include=dev --ignore-scripts && node religion-beta/build.mjs，输出目录 religion-beta/dist，框架 None。

## 维护

- quiz.html 中 chapters、stories、questions 管理三个章节、背景与九题。points 每行按选项顺序对应分数，weights 合计 100。第 1、3 题保留 E 选项。
- build.mjs 读取仓库中 backend/src/main/resources/data 目录下的地区及人物向量、中文名称和中文宗教轴评语。构建时提取宗教分数、中文简介、身份资料和图片路径，并复制人物肖像与旗帜。结果页复用原版 React 组件，入口位于 frontend/scripts/religion-report.jsx。缺失必需资料会阻止构建。
- 原创九题加权得到世俗端得分，导出 vector.religiao。七档评价沿用 AxisLevel，匹配度按 ProfileMatchScorer 指定单轴的公式在浏览器计算。修改上游 Java 规则时同步更新 levelFor 和 compatibility。
- 本版不上传回答和分数，不生成完整政治画像，不连接付费接口。原项目版权和许可见仓库 LICENSE。
