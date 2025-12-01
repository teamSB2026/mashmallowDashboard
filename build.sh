docker run --rm -v $(pwd):/app rrbuilder cargo build --release;
mv ./target/release/mashmallow ./