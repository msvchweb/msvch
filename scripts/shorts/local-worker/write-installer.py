import hashlib
import shutil
import struct
import sys
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZIP_STORED, ZipFile

source, kit, stub, temporary, target, version = sys.argv[1:]
source, kit, stub, temporary, target = map(Path, (source, kit, stub, temporary, target))
archive = temporary / "payload.zip"
pending = temporary / "setup.exe"
file_names = (
    "worker.mjs", "youtube.mjs", "selection.mjs", "composition.mjs", "media.mjs", "check.mjs",
    "transcribe.py", "credential.ps1", "launch.vbs", "speech.mjs", "sample-ko.wav",
)
with ZipFile(archive, "x", compression=ZIP_DEFLATED, compresslevel=1) as payload:
    for name in file_names:
        payload.write(source / name, name)
    payload.writestr("install.ps1", (source / "install.ps1").read_text(encoding="utf-8").encode("utf-8-sig"))
    payload.writestr("build-id.txt", version)
    manifest = []
    for path in sorted(kit.rglob("*")):
        if not path.is_file():
            continue
        if path.suffix.lower() in {".log", ".dpapi"} or path.name.lower() in {
            "settings.json", "source.wav", "original.mp4", "transcript.json",
        }:
            continue
        relative = "runtime/" + path.relative_to(kit).as_posix()
        with path.open("rb") as stream:
            manifest.append(hashlib.file_digest(stream, "sha256").hexdigest() + "  " + relative)
        method = ZIP_STORED if path.suffix in {".dll", ".exe", ".bin", ".pak", ".zip"} else ZIP_DEFLATED
        payload.write(path, relative, compress_type=method)
    payload.writestr("runtime-sha256.txt", "\n".join(manifest) + "\n")
with pending.open("xb") as output:
    for path in (stub, archive):
        with path.open("rb") as data:
            shutil.copyfileobj(data, output, 1024 * 1024)
    output.write(struct.pack("<q", archive.stat().st_size) + b"MSVCHZIP")
if target.exists():
    raise FileExistsError(target)
pending.rename(target)
