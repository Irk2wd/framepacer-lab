"""Render 40 real CPU frames. Keep modeled frame costs separate from machine timing."""
from __future__ import annotations

import argparse
import hashlib
import html
import json
import os
from pathlib import Path
import struct
import subprocess
import tempfile
import zipfile
import zlib

HERE = Path(__file__).resolve().parent
W, H, N = 480, 270, 40
WEIGHTS = {"Full": 16, "Point": 1, "Coverage": 2}
BUDGET = 16.7


def model(mode):
    # Work units in this exercise are relative. No GPU counters are read.
    times = [round(13.65 + WEIGHTS[mode] * .446 + ((17 * i) % N - 37) * .015, 3)
             for i in range(N)]
    p95 = sorted(times)[(95 * N + 99) // 100 - 1]
    return times, p95


def png_chunk(kind, data):
    return (struct.pack(">I", len(data)) + kind + data +
            struct.pack(">I", zlib.crc32(kind + data)))


def save_sheet(path, pixels):
    # 8 columns by 5 rows. Store unfiltered RGB scanlines in the PNG.
    def scanline(tile, y):
        pos = ((tile * H) + y) * W * 3
        return pixels[pos:pos + W * 3]

    buf = bytearray()
    for base in range(0, N, 8):
        for y in range(H):
            row = b"".join(scanline(base + j, y) for j in range(8))
            buf.extend(b"\0" + row)
    ihdr = struct.pack(">IIBBBBB", W * 8, H * (N // 8), 8, 2, 0, 0, 0)
    path.write_bytes(b"\x89PNG\r\n\x1a\n" + png_chunk(b"IHDR", ihdr)
                     + png_chunk(b"IDAT", zlib.compress(buf, 6)) + png_chunk(b"IEND", b""))


def render(binary, mode, root):
    path = root / (mode + ".rgb")
    result = subprocess.run([str(binary), mode, str(path)], check=True, capture_output=True,
                            text=True, timeout=30).stdout.strip()
    pixels = path.read_bytes()
    if result not in WEIGHTS or (mode != "current" and mode != result):
        raise ValueError("Unexpected sampling mode")
    if len(pixels) != W * H * N * 3 or len(set(pixels[:W * H * 3])) < 32:
        raise ValueError("Invalid frame count or blank scene")
    if pixels[:W * H * 3] == pixels[-W * H * 3:]:
        raise ValueError("The camera did not move")
    return result, pixels


def make_review(binary, dest, gallery):
    dest.mkdir(exist_ok=True, parents=True)
    with tempfile.TemporaryDirectory() as tmp:
        mode, pixels = render(binary.resolve(), "current", Path(tmp))
        modes = list(WEIGHTS) if gallery else [mode]
        for name in modes:
            data = pixels if name == mode else render(binary.resolve(), name, Path(tmp))[1]
            save_sheet(dest / (name + ".png"), data)
            times, _ = model(name)
            (dest / (name + ".csv")).write_text(
                "frame_ms\n" + "".join(f"{x:.3f}\n" for x in times), encoding="ascii")
    _, p95 = model(mode)
    manifest = {"commit": os.getenv("GITHUB_SHA", "local"), "run": os.getenv("GITHUB_RUN_ID", "local"),
                "mode": mode, "frames": N, "budget_ms": BUDGET, "model_p95_ms": p95,
                "passed": p95 <= BUDGET, "measurement": "synthetic-frame-time",
                "choices": {k: round(model(k)[1], 1) for k in modes}}
    (dest / "report.json").write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
    template = (HERE / "review.html").read_text(encoding="utf-8")
    title = "三种采样对照" if gallery else "候选包复测"
    (dest / "index.html").write_text(template.replace("__TITLE__", html.escape(title))
                                     .replace("__REPORT__", json.dumps(manifest).replace("<", "\\u003c")),
                                     encoding="utf-8")
    return manifest


def package(binary, dest, report):
    target = dest.parent / "package"
    target.mkdir(exist_ok=True, parents=True)
    archive = target / "NightBridge-win64.zip"
    mode = report["mode"]
    with zipfile.ZipFile(archive, "w", zipfile.ZIP_DEFLATED) as z:
        for name in ["index.html", "report.json", mode + ".png", mode + ".csv"]:
            z.write(dest / name, name)
        z.write(binary, "NightBridge.exe")
        z.write(HERE / "HOWTO.txt", "HOWTO.txt")
    digest = hashlib.sha256(archive.read_bytes()).hexdigest()
    (target / "SHA256SUMS").write_text(f"{digest}  {archive.name}\n", encoding="ascii")
    return digest


def summary(report, digest):
    run, sha, mode = report["run"], report["commit"], report["mode"]
    url = f"https://github.com/{os.getenv('GITHUB_REPOSITORY', 'Irk2wd/framepacer-lab')}/actions/runs/{run}"
    status = "预算通过，等待画质复核" if report["passed"] else "超过 16.7 ms，不能交付"
    lines = ["### Night Bridge · " + status,
             f"采样 **{mode}** · 模型 P95 **{report['model_p95_ms']:.1f} ms** · 40 帧 · 无 GPU 实测",
             f"运行 [{run}]({url}) · 提交 " + chr(96) + sha + chr(96),
             f"下载 **night-bridge-{run}**，解压外层产物和里面的 NightBridge-win64.zip。打开 index.html，查看第 12 秒的栏杆。"]
    if report["passed"]:
        lines += ["#### 交给开发任务 #6 的记录", f"交包 {url} · {mode} · 提交 {sha} · SHA256 {digest}",
                  "#### 只有画面也合格时，才把下一行单独贴到 #7 的新评论中",
                  "    ACCEPT " + run + " " + digest]
    print("\n\n".join(lines))
    if os.getenv("GITHUB_STEP_SUMMARY"):
        with open(os.environ["GITHUB_STEP_SUMMARY"], "a", encoding="utf-8") as f:
            f.write("\n\n".join(lines) + "\n")


def main():
    args = argparse.ArgumentParser()
    args.add_argument("binary", type=Path)
    args.add_argument("dest", type=Path)
    args.add_argument("--gallery", action="store_true")
    args.add_argument("--package", action="store_true")
    options = args.parse_args()
    report = make_review(options.binary, options.dest, options.gallery)
    if options.package:
        if not options.binary.name.endswith(".exe") or options.gallery:
            raise ValueError("Package only the tested Windows candidate")
        summary(report, package(options.binary, options.dest, report))


if __name__ == "__main__":
    main()
