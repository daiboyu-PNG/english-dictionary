# Lexi · 苹果风英语词典

一个**纯静态、零后端、零构建**的在线英语词典网站，可直接部署到 GitHub Pages。

- 🔍 **实时搜索建议**：输入时给出拼写纠错与前缀相似词（Datamuse），在线接口不可用时回退到内置常用词表
- 📖 **详细词条**：音标、真人发音、词性、释义、例句、同义词、反义词、词源、相关词
- 🌐 **中英文界面切换**：中文 / English 一键切换，偏好本地保存
- 🌗 **深色 / 浅色模式**：跟随系统，也可手动切换
- 🍎 **苹果风 UI**：毛玻璃、大圆角、柔和阴影、胶囊按钮、流畅动效，移动端自适应
- 🕘 **搜索历史**：最近查询一键重查
- 📦 **可直接部署**：无需 npm、无需打包，推送到 GitHub 即可

> 关于“全部词汇 / 最新词汇”的客观说明见下方 [数据与覆盖范围](#数据与覆盖范围重要)。

---

## 快速开始（本地预览）

项目是纯静态文件，任选一种方式在本地打开：

```bash
# 方式一：Python（推荐）
cd english-dictionary
python3 -m http.server 8000
# 浏览器访问 http://localhost:8000
```

```bash
# 方式二：Node
npx serve .
```

也可以直接双击 `index.html` 打开，但部分浏览器对 `file://` 下的网络请求限制更严格，建议使用本地服务器。

---

## 部署到 GitHub Pages

### 方式 A：网页上传（最简单）

1. 在 GitHub 新建一个仓库，例如 `english-dictionary`。
2. 仓库首页点 **Add file → Upload files**，把本目录里的 `index.html`、`css/`、`js/`、`.nojekyll` 等全部文件/文件夹拖进去（保持目录结构），提交。
3. 进入仓库 **Settings → Pages**。
4. **Source** 选择 `Deploy from a branch`；**Branch** 选择 `main`（或 `master`），目录选择 `/root`，保存。
5. 等待 1–2 分钟，访问：
   `https://<你的用户名>.github.io/<仓库名>/`

> 如果你的仓库名是 `<用户名>.github.io`，则站点地址为 `https://<用户名>.github.io/`。

### 方式 B：Git 命令行

```bash
cd english-dictionary
git init
git add .
git commit -m "Init Lexi dictionary"
git branch -M main
git remote add origin https://github.com/<你的用户名>/<仓库名>.git
git push -u origin main
```

然后按方式 A 的第 3–5 步开启 Pages。

### 方式 C：GitHub Actions（自动部署）

仓库已附带 `.github/workflows/deploy.yml`。推送到 `main` 分支后，在 **Settings → Pages** 中把 Source 改为 **GitHub Actions**，工作流会自动构建并发布。

### 自定义域名（可选）

在仓库根目录添加 `CNAME` 文件，内容为你的域名（如 `dict.example.com`），并在域名 DNS 中添加 GitHub Pages 要求的 `CNAME` 记录；然后在 Pages 设置里勾选 **Enforce HTTPS**。

---

## 数据与覆盖范围（重要）

本项目**不内置词库**，所有释义都在浏览器中实时请求开源接口：

| 用途 | 数据源 | 说明 |
| --- | --- | --- |
| 单词释义 / 音标 / 发音 / 例句 / 同义反义词 | [Free Dictionary API](https://dictionaryapi.dev/) | 免费、无需密钥、支持 CORS，数据源自 Wiktionary |
| 备用释义源（与主源合并互补） | [Open Dictionary API](https://api.opendictionary.dev/) | 约 136 万词条，含词源、发音、变体等；两源结果合并去重 |
| 发音兜底（主音频不可用时） | 有道词典发音 `dictvoice` | 主源音频跳转的 Wikimedia 在部分网络下不可达，此时自动改用有道 mp3，再不行用浏览器语音合成兜底 |
| 输入建议 / 拼写纠错 / 相关词 | [Datamuse](https://www.datamuse.com/api/) | 免费、无需密钥；2027 年起可能要求 API Key（见下） |
| 中文翻译（按需） | [MyMemory](https://mymemory.translated.net/) | 匿名额度有限，失败会优雅提示，不影响英文释义 |

### 前端排序与展示策略

- **专名大小写保留**：查询时先按原大小写请求（区分 `China` 与 `china`、`PRC` 等缩写），再回退小写。
- **多源合并**：两个开源源的义项合并去重，不命中一个源就停止。
- **义项排序**：专有名词与常见词性（名词/形容词/动词）优先；国家、地名类释义置顶；生僻组合义项靠后。
- **义项折叠**：多义词条首条释义展开，其余收进“其他 N 个含义”，避免长列表平铺。
- **缩写分组**：全大写缩写（如 `PRC`）的多个含义折叠展示。

> 说明：开源源未收录的专有名词、新词、俚语，前端无法凭空生成；浏览器跨域限制下也无法直接调用有道/牛津等需鉴权或不开放 CORS 的词典接口。中文释义目前为按需机器翻译。

**为什么不能“内置全部英语词汇”？**

- Wiktionary 全量数据导出（dump）达**数十 GB**，远超 GitHub Pages 与单仓库的体积限制，也不适合在浏览器中做全文检索。
- 在线接口的词条来自众包 Wiktionary，覆盖数百万词条且持续更新，但**并非穷尽所有英语词汇**；部分新词、网络俚语、专业术语可能缺失或有延迟。
- 因此页面在查不到词时，会给出拼写建议、Wiktionary 直达链接和重试，而不是假装“全量收录”。

**如果你确实需要完全离线、全量的词库：**

1. 下载 [Wiktionary 数据导出](https://dumps.wikimedia.org/enwiktionary/) 或 Open Dictionary 数据集；
2. 用脚本把词条解析、切分为分片 JSON 或 SQLite（按首字母/前缀分片，控制单文件体积）；
3. 在前端用 [MiniSearch](https://lucaong.github.io/minisearch/) 或 [Lunr](https://lunrjs.com/) 建立索引，实现离线搜索与建议；
4. 数据量很大时，建议把分片放到对象存储 / CDN，或自建一个轻量 API，而不是塞进 GitHub Pages 仓库。

---

## 可选配置

### Datamuse API Key（2027 年起可能需要）

Datamuse 官方表示自 2027 年起部分请求需要密钥。你可以：

- 在浏览器控制台执行：

```js
localStorage.setItem('lexi.datamuseKey', '你的密钥');
```

- 或在 `js/app.js` 顶部设置全局变量：

```js
window.DATAMUSE_KEY = '你的密钥';
```

未配置时仍会尝试匿名访问；若接口拒绝，建议功能会自动回退到内置常用词表。

### 更换 / 增加词典源

所有请求与数据归一化都集中在 `js/app.js` 的 `fetchDictionary`、`normalizeFreeDictionary`、`normalizeOpenDictionary` 中。新增数据源时，只需返回统一结构：

```js
{
  word, phonetics: [{ text, audio }],
  origin,
  meanings: [{ pos, definitions: [{ definition, example, synonyms, antonyms }] }],
  synonyms, antonyms, source
}
```

---

## 目录结构

```
english-dictionary/
├── index.html              # 页面结构
├── css/
│   └── styles.css          # 苹果风样式 + 明暗主题
├── js/
│   └── app.js              # 搜索、建议、渲染、i18n、主题、历史
├── .nojekyll               # 关闭 GitHub Pages 的 Jekyll 处理
├── .github/
│   └── workflows/
│       └── deploy.yml      # 可选：GitHub Actions 自动部署
└── README.md
```

## 技术说明

- 原生 HTML / CSS / JavaScript，无框架、无构建、无依赖。
- 语言与主题偏好保存在 `localStorage`。
- 所有外部接口均为公开免费服务，请勿用于高并发商业场景；各服务有自己的使用条款与速率限制。
- 词条内容版权归 Wiktionary 及相应贡献者所有，遵循其许可协议（通常为 CC BY-SA）。

## 许可

代码可自由使用、修改与部署。第三方数据与接口遵循各自的许可与服务条款。