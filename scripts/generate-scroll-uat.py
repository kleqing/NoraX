"""Generate tagged silent WAVs for importing into an isolated NoraX UAT library."""
import argparse
import io
import struct
import wave
from pathlib import Path


def tag_frame(name, value):
    payload = b"\x01" + value.encode("utf-16")
    return name.encode("ascii") + struct.pack(">I", len(payload)) + b"\0\0" + payload


def make_wav(title, artist, album, genre, track):
    audio = io.BytesIO()
    with wave.open(audio, "wb") as wav:
        wav.setnchannels(1)
        wav.setsampwidth(2)
        wav.setframerate(16000)
        wav.writeframes(b"\0\0" * 16000)
    frames = b"".join(
        tag_frame(name, value)
        for name, value in [
            ("TIT2", title), ("TPE1", artist), ("TPE2", artist),
            ("TALB", album), ("TCON", genre), ("TRCK", str(track)),
        ]
    )
    size = len(frames)
    tag = b"ID3\x03\x00\x00" + bytes(
        (size >> shift) & 0x7f for shift in (21, 14, 7, 0)
    ) + frames
    chunk = b"id3 " + struct.pack("<I", len(tag)) + tag + (b"\0" if len(tag) % 2 else b"")
    result = bytearray(audio.getvalue() + chunk)
    struct.pack_into("<I", result, 4, len(result) - 8)
    return result


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("directory", type=Path, help="New or empty output directory")
    args = parser.parse_args()
    root = args.directory.resolve()
    if root.exists() and any(root.iterdir()):
        raise SystemExit(f"Refusing to write into non-empty directory: {root}")
    root.mkdir(parents=True, exist_ok=True)
    for album_no in range(40):
        artist = f"UAT Artist {album_no + 1:02}"
        album = f"UAT Album {album_no + 1:02}"
        genre = f"UAT Genre {album_no % 10 + 1:02}"
        folder = root / f"Collection {album_no // 8 + 1:02}" / artist / album
        folder.mkdir(parents=True)
        for track in range(1, 7):
            title = f"UAT Song {album_no + 1:02}-{track:02}"
            (folder / f"{title}.wav").write_bytes(make_wav(title, artist, album, genre, track))
    print(f"Created 240 tagged WAV files in {root}")


if __name__ == "__main__":
    main()
