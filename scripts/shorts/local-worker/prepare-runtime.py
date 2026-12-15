"""Assemble a pilot Windows runtime from independently validated tool distributions."""
import argparse
from importlib import metadata
from pathlib import Path
import shutil
import sys

from packaging.requirements import Requirement


def copy_python(destination):
    base = Path(sys.base_prefix)
    site_packages = base / "Lib" / "site-packages"
    dist_target = destination / "Lib" / "site-packages"
    shutil.copytree(base / "Lib", destination / "Lib", ignore=shutil.ignore_patterns(
        "site-packages", "test", "tests", "__pycache__", "idlelib", "turtledemo", "ensurepip"
    ))
    shutil.copytree(base / "DLLs", destination / "DLLs")
    for name in ("python.exe", "python3.dll", "LICENSE.txt"):
        shutil.copy2(base / name, destination / name)
    for dll in (*base.glob("python3*.dll"), *base.glob("vcruntime*.dll")):
        shutil.copy2(dll, destination / dll.name)

    pending = ["faster-whisper", "yt-dlp"]
    try:
        metadata.version("yt-dlp-ejs")
        pending.append("yt-dlp-ejs")
    except metadata.PackageNotFoundError:
        pass
    seen = {}
    while pending:
        name = pending.pop()
        normalized = name.lower().replace("_", "-")
        if normalized in seen:
            continue
        dist = metadata.distribution(name)
        seen[normalized] = dist.version
        for file in dist.files or ():
            source = Path(dist.locate_file(file))
            if not source.is_relative_to(site_packages) or not source.is_file() or source.suffix == ".pyc":
                continue
            relative = source.relative_to(site_packages)
            if ".." in relative.parts:
                continue
            target = dist_target / relative
            target.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(source, target)
        for required in dist.requires or ():
            req = Requirement(required)
            if not req.marker or req.marker.evaluate({"extra": ""}):
                pending.append(req.name)
    return seen


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("target", type=Path)
    parser.add_argument("--cublas", type=Path, help="Isolated nvidia-cublas-cu12 wheel installation")
    for name in ("node", "ffmpeg", "ffprobe", "hyperframes", "chrome", "model", "font", "gsap", "notices"):
        parser.add_argument("--" + name, required=True, type=Path)
    args = parser.parse_args()
    output = args.target.resolve()
    output.mkdir(parents=True, exist_ok=False)
    versions = copy_python(output / "python")
    if args.cublas:
        dist = next(d for d in metadata.distributions(path=[str(args.cublas)])
                    if d.metadata["Name"].lower().replace("_", "-") == "nvidia-cublas-cu12")
        cuda = output / "cuda"
        cuda.mkdir()
        for name in ("cublas64_12.dll", "cublasLt64_12.dll"):
            shutil.copy2(args.cublas / "nvidia" / "cublas" / "bin" / name, cuda)
        license_file = next(f for f in dist.files if f.name.lower() == "license.txt")
        shutil.copy2(dist.locate_file(license_file), cuda / f"cuBLAS-{dist.version}-License.txt")
    for name, source in {
        "node.exe": args.node, "ffmpeg.exe": args.ffmpeg, "ffprobe.exe": args.ffprobe,
        "font.ttf": args.font, "gsap.min.js": args.gsap, "THIRD-PARTY-NOTICES.txt": args.notices,
    }.items():
        shutil.copy2(source, output / name)
    shutil.copytree(args.hyperframes, output / "hyperframes")
    shutil.copytree(args.chrome, output / "chrome")
    shutil.copytree(args.model, output / "whisper-medium")
    (output / "python-distributions.txt").write_text(
        "".join(f"{name}=={version}\n" for name, version in sorted(versions.items())), encoding="utf-8"
    )


if __name__ == "__main__":
    main()
