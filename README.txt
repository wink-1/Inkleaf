你这个需求，核心不是“Markdown 编辑器”，而是：

**Markdown ↔ 富文本文档模型 ↔ 所见即所得编辑器**

推荐技术选择：

```text
Tauri + Vue 3 + TipTap + Markdown-it/remark + Shiki + KaTeX + Mermaid
```

## 一、技术选型

### 1. 桌面客户端：Tauri

用于做轻量桌面应用。

负责：

```text
打开文件
保存文件
读取文件夹
最近文件
系统菜单
窗口控制
本地配置
```

不建议 Electron，太重。

---

### 2. 前端框架：Vue 3

推荐 Vue 3，和 TipTap 集成比较舒服。

```text
Vue 3 + Vite + Pinia + Vue Router
```

React 也可以，但如果你追求开发效率，Vue 更顺。

---

### 3. 核心编辑器：TipTap

这是最关键的。

TipTap 基于 ProseMirror，适合实现 Typora 风格的：

````text
输入 # 空格 → 自动变成一级标题
输入 **文字** → 显示为加粗
输入 > 空格 → 自动变成引用块
输入 ``` → 自动变成代码块
输入 - 空格 → 自动变成列表
````

它比 CodeMirror 更适合“所见即所得”。

---

### 4. Markdown 解析与保存

可以用：

```text
Markdown-it / remark / unified
```

用途：

```text
打开文件：Markdown → TipTap 文档结构
保存文件：TipTap 文档结构 → Markdown
```

这里是难点，因为你需要保证保存后的 Markdown 格式尽量稳定。

---

### 5. 代码高亮：Shiki

比 highlight.js 更漂亮，适合做 Typora 风格代码块。

```text
代码块编辑
代码高亮
暗色 / 亮色主题
```

---

### 6. 数学公式：KaTeX

用于支持：

```markdown
$E = mc^2$

$$
a^2 + b^2 = c^2
$$
```

---

### 7. 图表：Mermaid

用于支持：

````markdown
```mermaid
graph TD
A --> B
```
````

---

## 二、整体架构大纲

```text
Markdown Client
├── Tauri 后端
│   ├── 文件读取
│   ├── 文件保存
│   ├── 文件夹扫描
│   ├── 最近文件
│   └── 本地配置
│
├── 前端 UI
│   ├── 顶部菜单栏
│   ├── 左侧文件树
│   ├── 中间编辑区
│   ├── 右侧大纲栏
│   └── 底部状态栏
│
├── 编辑器核心
│   ├── TipTap Editor
│   ├── Markdown 快捷输入规则
│   ├── 块级节点渲染
│   ├── 行内样式渲染
│   └── 光标与选区控制
│
├── Markdown 转换层
│   ├── Markdown → Editor JSON
│   ├── Editor JSON → Markdown
│   ├── 图片路径处理
│   └── Front Matter 处理
│
└── 扩展能力
    ├── 代码高亮 Shiki
    ├── 数学公式 KaTeX
    ├── Mermaid 图表
    ├── 表格编辑
    ├── 导出 PDF
    └── 主题系统
```

## 三、开发顺序

### 第一阶段：MVP

先做这些：

```text
1. 新建 / 打开 / 保存 md 文件
2. TipTap 编辑器
3. 标题、加粗、斜体、引用、列表、代码块
4. Markdown 文件和编辑器内容互转
5. 自动保存
6. 深色模式
```

### 第二阶段：Typora 风格体验

```text
1. Markdown 快捷输入规则
2. 输入后即时转换
3. 代码块高亮
4. 图片拖拽插入
5. 表格编辑
6. 右侧大纲
7. 字数统计
```

### 第三阶段：高级功能

```text
1. 数学公式
2. Mermaid
3. 导出 PDF
4. 主题市场
5. 插件系统
6. 多标签页
7. 文件夹项目管理
```

## 四、最推荐组合

```text
Tauri + Vue 3 + TipTap + markdown-it + Shiki + KaTeX + Mermaid
```

一句话总结：

**用 Tauri 做轻量桌面壳，用 TipTap 做 Typora 式所见即所得编辑器，用 Markdown 转换层保证最终仍然保存为 `.md` 文件。**
