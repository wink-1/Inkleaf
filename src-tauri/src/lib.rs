use serde::{Deserialize, Serialize};
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::Mutex;
use tauri::menu::{Menu, MenuItem, PredefinedMenuItem, Submenu};
use tauri::{Emitter, Manager, State, Url};

#[derive(Debug, Default)]
struct PendingOpenFiles(Mutex<Vec<String>>);

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
struct FileTreeNode {
    name: String,
    path: String,
    kind: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    children: Option<Vec<FileTreeNode>>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase", default)]
struct WorkspaceSettings {
    auto_save: bool,
    editor_width: u16,
    font_size: u16,
    code_theme: String,
    layout_mode: String,
    sidebar_visible: bool,
    outline_visible: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase", default)]
struct RecentState {
    recent_files: Vec<String>,
    recent_folders: Vec<String>,
    settings: WorkspaceSettings,
}

impl Default for WorkspaceSettings {
    fn default() -> Self {
        Self {
            auto_save: false,
            editor_width: 1120,
            font_size: 17,
            code_theme: "github-dark".to_string(),
            layout_mode: "writing".to_string(),
            sidebar_visible: false,
            outline_visible: false,
        }
    }
}

impl Default for RecentState {
    fn default() -> Self {
        Self {
            recent_files: Vec::new(),
            recent_folders: Vec::new(),
            settings: WorkspaceSettings::default(),
        }
    }
}

#[tauri::command]
fn read_markdown_file(path: String) -> Result<String, String> {
    fs::read_to_string(&path).map_err(|error| {
        format!(
            "Failed to read Markdown file '{}': {}",
            display_path(&path),
            error
        )
    })
}

#[tauri::command]
fn write_markdown_file(path: String, content: String) -> Result<(), String> {
    fs::write(&path, content).map_err(|error| {
        format!(
            "Failed to write Markdown file '{}': {}",
            display_path(&path),
            error
        )
    })
}

#[tauri::command]
fn read_directory_tree(path: String) -> Result<Vec<FileTreeNode>, String> {
    directory_children(Path::new(&path))
}

#[tauri::command]
fn get_recent_state(app: tauri::AppHandle) -> Result<RecentState, String> {
    let path = recent_state_path(&app)?;
    if !path.exists() {
        return Ok(RecentState::default());
    }

    let content = fs::read_to_string(&path).map_err(|error| {
        format!(
            "Failed to read workspace state '{}': {}",
            path.display(),
            error
        )
    })?;

    serde_json::from_str(&content).map_err(|error| format!("Failed to parse workspace state: {error}"))
}

#[tauri::command]
fn save_recent_state(app: tauri::AppHandle, state: RecentState) -> Result<(), String> {
    let path = recent_state_path(&app)?;
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent).map_err(|error| {
            format!(
                "Failed to create workspace state directory '{}': {}",
                parent.display(),
                error
            )
        })?;
    }

    let content = serde_json::to_string_pretty(&state)
        .map_err(|error| format!("Failed to serialize workspace state: {error}"))?;
    fs::write(&path, content).map_err(|error| {
        format!(
            "Failed to write workspace state '{}': {}",
            path.display(),
            error
        )
    })
}

#[tauri::command]
fn take_pending_open_files(state: State<'_, PendingOpenFiles>) -> Result<Vec<String>, String> {
    let mut paths = state
        .0
        .lock()
        .map_err(|error| format!("Failed to access pending open files: {error}"))?;
    Ok(paths.drain(..).collect())
}

pub fn run() {
    let app = tauri::Builder::default()
        .manage(PendingOpenFiles::default())
        .plugin(tauri_plugin_dialog::init())
        .menu(build_menu)
        .on_menu_event(|app, event| {
            let _ = app.emit("inkleaf-menu", event.id().as_ref());
        })
        .invoke_handler(tauri::generate_handler![
            read_markdown_file,
            write_markdown_file,
            read_directory_tree,
            get_recent_state,
            save_recent_state,
            take_pending_open_files
        ])
        .build(tauri::generate_context!())
        .expect("error while building Inkleaf");

    app.run(|app_handle, event| {
        #[cfg(any(target_os = "macos", target_os = "ios", target_os = "android"))]
        if let tauri::RunEvent::Opened { urls } = event {
            queue_open_files(app_handle, markdown_paths_from_urls(urls));
        }
    });
}

fn build_menu(app: &tauri::AppHandle) -> tauri::Result<Menu<tauri::Wry>> {
    let new = MenuItem::with_id(app, "new", "New", true, Some("CmdOrCtrl+N"))?;
    let open_file = MenuItem::with_id(app, "open-file", "Open File...", true, Some("CmdOrCtrl+O"))?;
    let open_folder =
        MenuItem::with_id(app, "open-folder", "Open Folder...", true, Some("CmdOrCtrl+Shift+O"))?;
    let save = MenuItem::with_id(app, "save", "Save", true, Some("CmdOrCtrl+S"))?;
    let save_as = MenuItem::with_id(app, "save-as", "Save As...", true, Some("CmdOrCtrl+Shift+S"))?;
    let close_tab = MenuItem::with_id(app, "close-tab", "Close Tab", true, Some("CmdOrCtrl+W"))?;
    let settings = MenuItem::with_id(app, "settings", "Settings", true, Some("CmdOrCtrl+,"))?;
    let toggle_theme = MenuItem::with_id(app, "toggle-theme", "Toggle Theme", true, None::<&str>)?;

    let file_menu = Submenu::with_items(
        app,
        "File",
        true,
        &[
            &new,
            &open_file,
            &open_folder,
            &PredefinedMenuItem::separator(app)?,
            &save,
            &save_as,
            &PredefinedMenuItem::separator(app)?,
            &close_tab,
            &PredefinedMenuItem::quit(app, None)?,
        ],
    )?;
    let edit_menu = Submenu::with_items(
        app,
        "Edit",
        true,
        &[
            &PredefinedMenuItem::undo(app, None)?,
            &PredefinedMenuItem::redo(app, None)?,
            &PredefinedMenuItem::separator(app)?,
            &PredefinedMenuItem::cut(app, None)?,
            &PredefinedMenuItem::copy(app, None)?,
            &PredefinedMenuItem::paste(app, None)?,
            &PredefinedMenuItem::select_all(app, None)?,
        ],
    )?;
    let view_menu = Submenu::with_items(app, "View", true, &[&toggle_theme])?;
    let app_menu = Submenu::with_items(app, "Inkleaf", true, &[&settings])?;

    Menu::with_items(app, &[&app_menu, &file_menu, &edit_menu, &view_menu])
}

fn directory_children(path: &Path) -> Result<Vec<FileTreeNode>, String> {
    let mut nodes = Vec::new();
    let entries = fs::read_dir(path).map_err(|error| {
        format!(
            "Failed to read directory '{}': {}",
            path.display(),
            error
        )
    })?;

    for entry in entries {
        let entry = entry.map_err(|error| format!("Failed to inspect directory entry: {error}"))?;
        let path = entry.path();
        let name = entry.file_name().to_string_lossy().to_string();

        if name.starts_with('.') {
            continue;
        }

        if path.is_dir() {
            let children = directory_children(&path)?;
            if !children.is_empty() {
                nodes.push(FileTreeNode {
                    name,
                    path: path.display().to_string(),
                    kind: "directory".to_string(),
                    children: Some(children),
                });
            }
        } else if is_markdown_path(&path) {
            nodes.push(FileTreeNode {
                name,
                path: path.display().to_string(),
                kind: "file".to_string(),
                children: None,
            });
        }
    }

    nodes.sort_by(|a, b| match (a.kind.as_str(), b.kind.as_str()) {
        ("directory", "file") => std::cmp::Ordering::Less,
        ("file", "directory") => std::cmp::Ordering::Greater,
        _ => a.name.to_lowercase().cmp(&b.name.to_lowercase()),
    });

    Ok(nodes)
}

fn is_markdown_path(path: &Path) -> bool {
    path.extension()
        .and_then(|extension| extension.to_str())
        .map(|extension| matches!(extension.to_ascii_lowercase().as_str(), "md" | "markdown" | "txt"))
        .unwrap_or(false)
}

fn recent_state_path(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    app.path()
        .app_data_dir()
        .map(|path| path.join("workspace-state.json"))
        .map_err(|error| format!("Failed to resolve app data directory: {error}"))
}

fn markdown_paths_from_urls(urls: Vec<Url>) -> Vec<String> {
    urls.into_iter()
        .filter_map(|url| url.to_file_path().ok())
        .filter(|path| is_markdown_path(path))
        .map(|path| path.display().to_string())
        .collect()
}

fn queue_open_files(app: &tauri::AppHandle, paths: Vec<String>) {
    if paths.is_empty() {
        return;
    }

    if let Some(state) = app.try_state::<PendingOpenFiles>() {
        if let Ok(mut pending) = state.0.lock() {
            for path in &paths {
                if !pending.contains(path) {
                    pending.push(path.clone());
                }
            }
        }
    }

    let _ = app.emit("inkleaf-open-files", paths);
}

fn display_path(path: &str) -> String {
    Path::new(path).display().to_string()
}

#[cfg(test)]
mod tests {
    use super::{directory_children, markdown_paths_from_urls, read_markdown_file, write_markdown_file};
    use tauri::Url;

    #[test]
    fn reads_utf8_markdown_files() {
        let file = tempfile::NamedTempFile::new().expect("temp file");
        std::fs::write(file.path(), "# 标题\n\nHello").expect("write fixture");

        let content = read_markdown_file(file.path().display().to_string()).expect("read markdown");

        assert_eq!(content, "# 标题\n\nHello");
    }

    #[test]
    fn writes_markdown_files() {
        let file = tempfile::NamedTempFile::new().expect("temp file");

        write_markdown_file(file.path().display().to_string(), "- item".to_string()).expect("write markdown");

        let content = std::fs::read_to_string(file.path()).expect("read written content");
        assert_eq!(content, "- item");
    }

    #[test]
    fn returns_read_errors() {
        let error = read_markdown_file("/path/that/does/not/exist.md".to_string()).expect_err("read error");

        assert!(error.contains("Failed to read Markdown file"));
    }

    #[test]
    fn directory_tree_filters_markdown_files() {
        let dir = tempfile::tempdir().expect("temp dir");
        std::fs::write(dir.path().join("a.md"), "# A").expect("write markdown");
        std::fs::write(dir.path().join("b.png"), "nope").expect("write other");
        std::fs::create_dir(dir.path().join("notes")).expect("nested dir");
        std::fs::write(dir.path().join("notes").join("c.txt"), "C").expect("write nested");

        let tree = directory_children(dir.path()).expect("tree");

        assert_eq!(tree.len(), 2);
        assert_eq!(tree[0].kind, "directory");
        assert_eq!(tree[1].name, "a.md");
    }

    #[test]
    fn markdown_paths_from_urls_filters_supported_files() {
        let dir = tempfile::tempdir().expect("temp dir");
        let markdown = dir.path().join("note.md");
        let image = dir.path().join("image.png");
        std::fs::write(&markdown, "# Note").expect("write markdown");
        std::fs::write(&image, "nope").expect("write image");

        let paths = markdown_paths_from_urls(vec![
            Url::from_file_path(&markdown).expect("markdown file url"),
            Url::from_file_path(&image).expect("image file url"),
            Url::parse("https://example.com/remote.md").expect("remote url"),
        ]);

        assert_eq!(paths, vec![markdown.display().to_string()]);
    }
}
