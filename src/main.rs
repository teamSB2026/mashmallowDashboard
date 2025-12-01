use csv::ReaderBuilder;
use rayon::prelude::*;
use reqwest::blocking::get;
use std::collections::HashMap;
use std::fs;
use std::fs::File;
use std::io::Write;
use std::path::{Path, PathBuf};
use std::process::Command;
use tempfile::tempdir;

use serde::Serialize;

#[derive(Debug, Default, Serialize)]
struct Record {
    team_record: f64,
    status: ImgStatus,
    id: String,
}

#[derive(Debug, Serialize, Default)]
enum ImgStatus {
    #[default]
    Remote,
    Local,
}

fn main() -> Result<(), Box<dyn std::error::Error>> {
    let sheet_id = "1jKAn2tP8k0ANlpBGBu3dF-P5eZG0jXOnvvEJkKCQ-cM";
    let gid = "1780616264";
    let url =
        format!("https://docs.google.com/spreadsheets/d/{sheet_id}/export?format=csv&gid={gid}");
    // 保存先ディレクトリ
    let temp_dir = tempdir()?;
    let save_dir = PathBuf::from(temp_dir.path());
    let dist_dir = PathBuf::from("./webp");

    // 画像URL列名（例: "画像"）
    let image_url_col = "画像";
    let team_col = "班番号"; // ファイル名に使う場合
    let team_record_col = "タワーの高さ";
    let mut game_record: HashMap<usize, Record> = HashMap::new();
    loop {
        // CSVデータ取得
        let resp = get(&url)?.text()?;

        // CSVパース
        let mut rdr = ReaderBuilder::new().from_reader(resp.as_bytes());

        let headers = rdr.headers()?.clone();
        let url_idx = headers.iter().position(|h| h == image_url_col).unwrap();
        let team_idx = headers.iter().position(|h| h == team_col).unwrap();
        let team_record_idx = headers.iter().position(|h| h == team_record_col).unwrap();

        // csvのデータを全てgame_recordにparse
        // entryで重複は最新データに上書き
        rdr.records().for_each(|f| {
            if let Ok(op) = f
                && let Some(url) = op.get(url_idx)
                && !url.is_empty()
            {
                let team_number = op
                    .get(team_idx)
                    .unwrap()
                    .parse::<usize>()
                    .unwrap_or_default();

                game_record.entry(team_number).insert_entry(Record {
                    team_record: op
                        .get(team_record_idx)
                        .and_then(|s| s.parse::<f64>().ok())
                        .map(|v| (v * 100.0).round() / 100.0)
                        .unwrap_or_default(),
                    status: ImgStatus::Remote,
                    id: url.split("open?id=").last().unwrap().to_string(),
                });
            }
        });

        // それぞれの画像がremoteにあるのか変換されてwebpフォルダに格納されているか確認
        // webpに変換できたら属性をlocalに書き換える
        game_record.par_iter_mut().for_each(|(_, record)| {
            if dist_dir.join(format!("{}.webp", record.id)).exists() {
                record.status = ImgStatus::Local;
            }
            record.status = match record.status {
                ImgStatus::Remote => {
                    let file = image_download(&record.id, &save_dir).unwrap_or_default();
                    match to_webp(&file, &dist_dir) {
                        Ok(_) => ImgStatus::Local,
                        Err(_) => ImgStatus::Remote,
                    }
                }
                ImgStatus::Local => ImgStatus::Local,
            }
        });
        // 新しい画像で更新された場合webpを削除
        // webpフォルダにアクセスして、recordに存在しないwebpを削除
        let webp_list = fs::read_dir(&dist_dir)?
            .filter_map(|entry| entry.ok())
            .filter(|entry| {
                entry
                    .path()
                    .extension()
                    .map(|ext| ext == "webp")
                    .unwrap_or(false)
            })
            .collect::<Vec<_>>();
        for entry in webp_list {
            let path = entry.path();
            let file_stem = path.file_stem().unwrap().to_str().unwrap();
            if !game_record.values().any(|record| record.id == file_stem) {
                fs::remove_file(&path)?;
                println!("Removed outdated image: {}", file_stem);
            }
        }

        // JSONファイルに保存
        let json_str = serde_json::to_string_pretty(&game_record)?;
        let old_file = fs::read_to_string("record.json").unwrap_or_default();
        if old_file != json_str {
            let mut file = File::create("record.json")?;
            file.write_all(json_str.as_bytes())?;
        }
        let sleep_duration = std::time::Duration::from_secs(3);
        std::thread::sleep(sleep_duration);
    }
}

fn image_download(id: &str, save_dir: &Path) -> Result<PathBuf, Box<dyn std::error::Error>> {
    let dl_url = format!("https://drive.google.com/uc?export=download&id={id}");

    let response = get(&dl_url)?;
    let content_disposition = format!(
        "{:?}",
        response
            .headers()
            .get(reqwest::header::CONTENT_DISPOSITION)
            .unwrap()
    );
    let ext = content_disposition
        .split("filename=")
        .last()
        .unwrap()
        .split(".")
        .last()
        .unwrap()
        .trim_matches(['"', '\\']);

    let img_bytes = response.bytes()?;
    let filename = format!("{id}.{ext}");
    let file_path = save_dir.join(filename);
    let mut file = File::create(&file_path)?;
    file.write_all(&img_bytes)?;
    println!("Downloaded image to {:?}", file_path);
    Ok(file_path)
}

fn to_webp(tar_file: &Path, dist_dir: &Path) -> Result<(), Box<dyn std::error::Error>> {
    fs::create_dir_all(dist_dir)?;
    if tar_file.is_file() {
        let newpath = tar_file.with_extension("webp");
        let outpath = dist_dir.join(newpath.file_name().unwrap());
        Command::new("magick")
            .arg(tar_file)
            .arg("-resize")
            .arg("900x1600")
            .arg("-quality")
            .arg("70")
            .arg(outpath)
            .status()?;
        Ok(())
    } else {
        Err("can not convert".into())
    }
}
