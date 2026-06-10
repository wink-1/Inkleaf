# Inkleaf

A lightweight, Typora-style WYSIWYG Markdown editor built with Tauri and Vue 3.

Inkleaf provides a seamless writing experience where Markdown syntax is instantly rendered as you type, combining the simplicity of plain text with the richness of formatted documents.

## Features

- **WYSIWYG Editing** — Write in Markdown and see the rendered result in real time, powered by TipTap (ProseMirror).
- **Markdown Shortcut Input** — Type `# ` for headings, `**text**` for bold, `> ` for blockquotes, and more — all converted instantly.
- **File Management** — Open, edit, and save `.md` / `.markdown` / `.txt` files directly from your desktop.
- **Code Highlighting** — Syntax highlighting for code blocks via highlight.js.
- **Dark Mode** — Built-in dark and light theme support.
- **Lightweight Desktop App** — Built on Tauri with a minimal footprint, no Electron overhead.

## Tech Stack

| Layer | Technology |
|---|---|
| Desktop Shell | [Tauri 2](https://tauri.app/) (Rust) |
| Frontend Framework | [Vue 3](https://vuejs.org/) + [Vite](https://vite.dev/) |
| Editor Engine | [TipTap](https://tiptap.dev/) (ProseMirror) |
| State Management | [Pinia](https://pinia.vuejs.org/) |
| Code Highlighting | [highlight.js](https://highlightjs.org/) / [lowlight](https://github.com/wooorm/lowlight) |
| Language | TypeScript |

## Getting Started

### Prerequisites

- [Node.js](https://nodejs.org/) (v18+)
- [Rust](https://www.rust-lang.org/tools/install) (for Tauri backend)
- Platform-specific dependencies for Tauri — see [Tauri Prerequisites](https://tauri.app/start/prerequisites/)

### Install Dependencies

```bash
npm install
```

### Run in Development Mode

```bash
npm run tauri dev
```

### Build for Production

```bash
npm run tauri build
```

### Run Tests

```bash
npm test
```

### Lint & Format

```bash
npm run lint
npm run format
```

## Project Structure

```
Inkleaf/
├── src/                  # Vue 3 frontend
│   ├── App.vue           # Main application component
│   ├── editor/           # TipTap editor extensions & configuration
│   ├── components/       # UI components
│   ├── services/         # Application services
│   ├── stores/           # Pinia stores
│   └── styles.css        # Global styles
├── src-tauri/            # Tauri (Rust) backend
│   ├── src/              # Rust source code
│   ├── tauri.conf.json   # Tauri configuration
│   └── Cargo.toml        # Rust dependencies
├── tests/                # Test files
├── index.html            # Entry HTML
├── vite.config.ts        # Vite configuration
└── package.json          # Node.js dependencies
```

## License

This project is in early development. License details to be determined.
