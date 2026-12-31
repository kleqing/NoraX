"""Create multi-root music and importable playlists for scroll UAT."""
import argparse
import runpy
from pathlib import Path

make_wav = runpy.run_path(str(Path(__file__).with_name("generate-scroll-uat.py")))["make_wav"]


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("directory", type=Path)
    args = parser.parse_args()
    root = args.directory.resolve()
    if root.exists() and any(root.iterdir()):
        raise SystemExit(f"Refusing to write into non-empty directory: {root}")
    music = root / "music"
    playlists = root / "playlists"
    playlists.mkdir(parents=True, exist_ok=True)
    paths = []
    for n in range(80):
        folder = music / f"UAT Folder {n + 1:02}"
        folder.mkdir(parents=True)
        for track in range(1, 5):
            title = f"UAT Song {n + 1:02}-{track:02}"
            file = folder / f"{title}.wav"
            file.write_bytes(make_wav(title, f"UAT Artist {n + 1:02}",
                                      f"UAT Album {n + 1:02}", f"UAT Genre {n + 1:02}", track))
            paths.append(file)
    for n in range(40):
        entries = paths[n * 4:] + paths[:n * 4]
        (playlists / f"UAT Playlist {n + 1:02}.m3u8").write_text(
            "#EXTM3U\n" + "\n".join(str(p) for p in entries[:100]) + "\n", encoding="utf-8"
        )
    print(f"Created 80 music roots, 320 songs and 40 playlists in {root}")


if __name__ == "__main__":
    main()
