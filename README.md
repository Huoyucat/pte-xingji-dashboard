# PTE 猩际全能练习看板

PTE猩际网站的练习数据统计 Tampermonkey 插件，支持 RS、WFD、DI、SGD 四种题型的练习数据抓取和可视化展示。

## 功能特点

- **支持四种题型**：RS（Repeat Sentence）、WFD（Write From Dictation）、DI（Describe Image）、SGD（Short Answer）
- **实时数据抓取**：自动识别并抓取练习记录，解决新纪录不实时统计的问题
- **全能看板**：悬浮按钮一键查看今日练习数据
- **去极值均分**：采用截尾均值算法（去掉10%最高分和10%最低分），更真实反映水平
- **本周回顾**：展示本周每日各科目练习数据
- **数据持久化**：使用 Tampermonkey 存储，刷新页面数据不丢失

## 安装方法

1. 安装 [Tampermonkey](https://www.tampermonkey.net/) 浏览器扩展
2. 点击插件图标 → "添加新脚本"
3. 将 `pte-xingji-dashboard.user.js` 文件内容复制粘贴进去
4. 按 Ctrl+S 保存

或者使用 GreasyFork（如果已发布）：
```
https://greasyfork.org/...
```

## 使用方法

1. 登录 [PTE猩际](https://www.ptexj.com/) 网站
2. 在练习记录页面，脚本会自动抓取数据
3. 点击右下角悬浮按钮 **"🏆 全能看板"** 查看统计

## 数据展示

### 今日战况
- **RS 均分**：口语复述句子平均分
- **WFD 正确率**：听写正确率百分比
- **DI 均分**：描述图片平均分
- **SGD 均分**：短问答平均分

### 对比功能
- 与昨日数据对比，显示上升/下降/持平
- 练习题目数量统计

### 本周明细
- 展示本周每天各科目去极值均分
- 方便追踪学习进度

## 技术细节

- **去极值算法**：截尾均值（Truncated Mean），去掉10%最高和最低分
- **数据存储**：使用 Tampermonkey 的 `GM_setValue` / `GM_getValue`
- **题型识别**：通过音频 URL 和页面元素智能识别题型
- **界面样式**：纯 CSS 内联样式，无外部依赖

## 兼容性

- **浏览器**：Chrome、Firefox、Edge、Safari（需安装 Tampermonkey）
- **网站**：PTE猩际 (ptexj.com)
- **题型**：RS、WFD、DI、SGD

## 更新日志

### v6.0
- 支持四种题型（RS、WFD、DI、SGD）
- 新增本周练习明细
- 优化新纪录识别逻辑

## 免责声明

本脚本仅供学习交流使用，请勿用于商业用途。使用本脚本产生的一切后果由使用者自行承担。

## 许可证

MIT License
