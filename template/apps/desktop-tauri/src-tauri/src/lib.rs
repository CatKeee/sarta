// #if updates
use serde::Deserialize;
// #endif
use serde::Serialize;
use tauri::{AppHandle, Manager};
// #if updates
use tauri_plugin_updater::{Update, UpdaterExt};
// #endif

// #if updates
/// Server address and update public key, shared with the UI
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct Config {
    server_url: String,
    tauri_public_key: String,
}
fn config() -> Config {
    serde_json::from_str(include_str!("../../../../packages/config/desktop.json")).expect("desktop.json is invalid")
}

// #endif
#[derive(Serialize)]
struct Info {
    version: String,
    platform: &'static str,
    packaged: bool,
}
#[tauri::command]
fn info(app: AppHandle) -> Info {
    let platform = match std::env::consts::OS {
        "macos" => "macos",
        "windows" => "windows",
        _ => "linux",
    };
    Info { version: app.package_info().version.to_string(), platform, packaged: !cfg!(debug_assertions) }
}

// #if login
fn token_entry(app: &AppHandle) -> Result<keyring::Entry, String> {
    keyring::Entry::new(&app.config().identifier, "session").map_err(|e| e.to_string())
}
#[tauri::command(async)]
fn get_token(app: AppHandle) -> Result<Option<String>, String> {
    match token_entry(&app)?.get_password() {
        Ok(token) => Ok(Some(token)),
        Err(keyring::Error::NoEntry) => Ok(None),
        Err(e) => Err(e.to_string()),
    }
}
#[tauri::command(async)]
fn set_token(app: AppHandle, token: Option<String>) -> Result<(), String> {
    let entry = token_entry(&app)?;
    match token {
        Some(token) => entry.set_password(&token).map_err(|e| e.to_string()),
        None => match entry.delete_credential() {
            Ok(()) | Err(keyring::Error::NoEntry) => Ok(()),
            Err(e) => Err(e.to_string()),
        },
    }
}

// #endif
// #if updates
/// Random client ID, only used to decide whether this client is in a staged rollout
fn client_id(app: &AppHandle) -> Result<String, String> {
    let dir = app.path().app_data_dir().map_err(|e| e.to_string())?;
    let file = dir.join("client-id");
    if let Ok(id) = std::fs::read_to_string(&file) {
        return Ok(id);
    }
    let id = uuid::Uuid::new_v4().to_string();
    std::fs::create_dir_all(&dir).and_then(|_| std::fs::write(&file, &id)).map_err(|e| e.to_string())?;
    Ok(id)
}

async fn find_update(app: &AppHandle) -> Result<Option<Update>, String> {
    let config = config();
    if cfg!(debug_assertions) || config.tauri_public_key.is_empty() {
        return Err("UPDATES_UNAVAILABLE".into());
    }
    let endpoint = format!("{}/api/updates/stable/{{{{target}}}}/{{{{arch}}}}/latest.json?cid={}", config.server_url, client_id(app)?);
    app.updater_builder()
        .pubkey(config.tauri_public_key)
        .endpoints(vec![endpoint.parse().map_err(|_| "serverUrl in desktop.json is invalid".to_string())?])
        .map_err(|e| e.to_string())?
        .build()
        .map_err(|e| e.to_string())?
        .check()
        .await
        .map_err(|e| e.to_string())
}

#[derive(Serialize)]
struct UpdateInfo {
    version: String,
    notes: String,
}
#[tauri::command]
async fn check_update(app: AppHandle) -> Result<Option<UpdateInfo>, String> {
    Ok(find_update(&app).await?.map(|u| UpdateInfo { version: u.version, notes: u.body.unwrap_or_default() }))
}
/// Check again before installing: the version may have just been withdrawn
#[tauri::command]
async fn install_update(app: AppHandle) -> Result<(), String> {
    let update = find_update(&app).await?.ok_or("NO_UPDATE")?;
    update.download_and_install(|_, _| {}, || {}).await.map_err(|e| e.to_string())?;
    app.restart()
}

// #endif
pub fn run() {
    tauri::Builder::default()
        // Must be registered first: a second launch brings up the existing window and passes it the deep link
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            if let Some(window) = app.get_webview_window("main") {
                let _ = window.unminimize();
                let _ = window.set_focus();
            }
        }))
        // #if login
        .plugin(tauri_plugin_deep_link::init())
        // #endif
        .plugin(tauri_plugin_opener::init())
        // #if updates
        .plugin(tauri_plugin_updater::Builder::new().build())
        // #endif
        .invoke_handler(tauri::generate_handler![
            info,
            // #if login
            get_token,
            set_token,
            // #endif
            // #if updates
            check_update,
            install_update,
            // #endif
        ])
        // #if login
        .setup(|_app| {
            // On macOS the installer declares the protocol; Windows in development and Linux register it at runtime
            #[cfg(any(target_os = "linux", all(debug_assertions, windows)))]
            {
                use tauri_plugin_deep_link::DeepLinkExt;
                _app.deep_link().register_all()?;
            }
            Ok(())
        })
        // #endif
        .run(tauri::generate_context!())
        .expect("failed to start the application");
}
