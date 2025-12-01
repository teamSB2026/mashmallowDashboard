# Debian 12 (bookworm) をベースイメージとする
FROM debian:bookworm-slim

# 環境変数の設定
ENV DEBIAN_FRONTEND=noninteractive
# Rustのバージョンを指定する場合、ここで変更
ENV RUSTUP_HOME=/usr/local/rustup
ENV CARGO_HOME=/usr/local/cargo
ENV PATH=$CARGO_HOME/bin:$PATH

# 必要なパッケージのインストール
# build-essential: 汎用ビルドツール
# curl: rustupのダウンロードに使用
# gcc-aarch64-linux-gnu: RPi 4B (aarch64) 向けのクロスリンカ
RUN apt update && \
    apt install -y \
        build-essential \
        curl \
        gcc-aarch64-linux-gnu \
        libssl-dev \
        pkg-config && \
    rm -rf /var/lib/apt/lists/*

# Rustのインストール
RUN curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh -s -- -y --default-toolchain stable

# RPi 4B (aarch64) ターゲットの追加
RUN rustup target add aarch64-unknown-linux-gnu

# ワークディレクトリの設定
WORKDIR /app