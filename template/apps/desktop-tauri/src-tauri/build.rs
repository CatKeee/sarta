fn main() {
    // #if updates
    println!("cargo:rerun-if-changed=../../../packages/config/desktop.json");
    // #endif
    tauri_build::build()
}
