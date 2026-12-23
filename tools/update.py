"""Optional updater: install the official GitHub source in a NEW sibling folder.

The currently running editor and user project files are never overwritten.
No downloaded code is executed by this script.
"""
from __future__ import annotations
import argparse
import io
import json
from pathlib import Path, PurePosixPath
import re
import stat
import tempfile
import urllib.request
import zipfile

VERSION_URL = "https://raw.githubusercontent.com/g77089070886-ship-it/ledogorsk-world-editor/main/version.json"
ARCHIVE_URL = "https://github.com/g77089070886-ship-it/ledogorsk-world-editor/archive/refs/heads/main.zip"
MAX_DOWNLOAD = 40_000_000
MAX_UNPACKED = 100_000_000
VERSION_RE = re.compile(r"^[0-9]+\.[0-9]+\.[0-9]+(?:-[A-Za-z0-9.]+)?$")


def fetch(url: str, limit: int) -> bytes:
    request = urllib.request.Request(url, headers={"User-Agent": "Ledogorsk-World-Editor-Updater/1.0"})
    with urllib.request.urlopen(request, timeout=30) as response:
        if not response.geturl().startswith("https://"):
            raise ValueError("Unexpected non-HTTPS redirect")
        data = response.read(limit + 1)
    if len(data) > limit:
        raise ValueError("Download exceeds size limit")
    return data


def version(data: bytes) -> str:
    value = json.loads(data)["version"]
    if not isinstance(value, str) or not VERSION_RE.fullmatch(value):
        raise ValueError("Invalid release version")
    return value


def unpack(data: bytes, destination: Path, expected: str) -> None:
    with zipfile.ZipFile(io.BytesIO(data)) as archive:
        entries = archive.infolist()
        if len(entries) > 3000 or sum(i.file_size for i in entries) > MAX_UNPACKED:
            raise ValueError("Archive exceeds extraction budget")
        roots = {PurePosixPath(i.filename).parts[0] for i in entries if i.filename}
        if len(roots) != 1:
            raise ValueError("Expected one archive root")
        seen: set[Path] = set()
        for entry in entries:
            p = PurePosixPath(entry.filename)
            if p.is_absolute() or ".." in p.parts or "\\" in entry.filename or ":" in entry.filename:
                raise ValueError("Invalid archive path")
            if stat.S_ISLNK(entry.external_attr >> 16):
                raise ValueError("Symbolic links are not supported")
            relative = p.parts[1:]
            if not relative:
                continue
            path = destination.joinpath(*relative)
            if path in seen:
                raise ValueError("Duplicate archive path")
            seen.add(path)
            if entry.is_dir():
                path.mkdir(parents=True, exist_ok=True)
            else:
                path.parent.mkdir(parents=True, exist_ok=True)
                with archive.open(entry) as source, path.open("xb") as target:
                    target.write(source.read(MAX_UNPACKED + 1))
    if not (destination / "index.html").is_file() or version((destination / "version.json").read_bytes()) != expected:
        raise ValueError("Archive release does not match requested version")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--yes", action="store_true", help="Install the new version without the interactive prompt")
    args = parser.parse_args()
    root = Path(__file__).resolve().parents[1]
    current = version((root / "version.json").read_bytes())
    remote = version(fetch(VERSION_URL, 4096))
    print(f"Installed: {current}; GitHub: {remote}")
    if current == remote:
        print("Already up to date.")
        return
    target = root.parent / f"ledogorsk-world-editor-{remote}"
    if target.exists():
        raise FileExistsError(f"Destination already exists: {target}")
    if not args.yes and input(f"Download to {target}? [y/N] ").strip().lower() != "y":
        return
    archive = fetch(ARCHIVE_URL, MAX_DOWNLOAD)
    with tempfile.TemporaryDirectory(prefix=".ledogorsk-update-", dir=root.parent) as temporary:
        staging = Path(temporary) / "release"
        staging.mkdir()
        unpack(archive, staging, remote)
        staging.rename(target)
    print(f"Installed: {target}. Open index.html in the new folder. Your previous copy and project files were preserved.")


if __name__ == "__main__":
    main()
