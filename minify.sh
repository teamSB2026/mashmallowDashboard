#!/bin/bash

# ディレクトリ内の.js, .css, .htmlファイルをminifyし、.min.ファイルを作成

find . -type f \( -name "*.js" -o -name "*.css" -o -name "*.html" \) | while read file; do
    # すでに.min.が含まれているファイルはスキップ
    if [[ "$file" =~ \.min\.(js|css|html)$ ]]; then
        continue
    fi
    ext="${file##*.}"
    base="${file%.*}"
    minified="${base}.min.${ext}"
    minify "$file" > "$minified"
    echo "Minified $file -> $minified"
done

cp index.min.html index.html
rm index.min.html