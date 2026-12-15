// no console window next to the pet on Windows release builds
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    happyfoo_lib::run()
}
