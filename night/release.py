"""Review a completed Windows build from GitHub. Never execute code from the candidate."""
from __future__ import annotations

import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import tempfile
import zipfile

VERSION = "v2.4.1"
BRANCH = "lab/night-bridge"
ZIP = "NightBridge-win64.zip"
WORKFLOW = ".github/workflows/night-ci.yml"


def gh(*args):
    return subprocess.run(["gh", *args], check=True, capture_output=True, text=True,
                          encoding="utf-8", timeout=100).stdout.strip()


def api(repo, path):
    return json.loads(gh("api", f"repos/{repo}/{path}"))


def package_info(folder, run):
    archive = folder / ZIP
    digest = hashlib.sha256(archive.read_bytes()).hexdigest()
    if (folder / "SHA256SUMS").read_text(encoding="ascii").split() != [digest, ZIP]:
        raise ValueError("SHA256SUMS does not match this package")
    with zipfile.ZipFile(archive) as z:
        report = json.loads(z.read("report.json"))
        mode = report["mode"]
        expected = {"HOWTO.txt", "index.html", "report.json", "NightBridge.exe",
                    mode + ".png", mode + ".csv"}
        if mode not in ("Point", "Full", "Coverage") or set(z.namelist()) != expected or len(z.infolist()) != 6:
            raise ValueError("Unexpected archive contents")
        if report["commit"] != run["head_sha"] or report["run"] != str(run["id"]):
            raise ValueError("Report and workflow run disagree")
    return report, digest


def blockers(repo, run, head, report, digest, tasks, comments):
    reasons = []
    if run["head_branch"] != BRANCH or run["head_sha"] != head:
        reasons.append(f"请选 {BRANCH} 分支最新提交的运行。")
    if (report["frames"] != 40 or report["measurement"] != "synthetic-frame-time"
            or not report["passed"] or not 0 < report["model_p95_ms"] <= 16.7):
        reasons.append("需要 40 帧完整报告，且模型 P95 ≤ 16.7 ms。")
    if report["mode"] != "Coverage":
        reasons.append("本次补丁只接受通过栏杆复测的 Coverage 方案。")
    for number in (6, 7, 8):
        task = tasks[number]
        if (task["milestone"] or {}).get("number") != 2:
            reasons.append(f"#{number} 应属于 {VERSION}。")
        if task["state"] != "closed" or task["state_reason"] != "completed":
            reasons.append(f"#{number} 还未按完成关闭。")
        if number in (6, 7) and not task["assignees"]:
            reasons.append(f"#{number} 还未分配负责人。")
    if (tasks[9]["milestone"] or {}).get("number") == 2:
        reasons.append("先把 #9 移出本版里程碑，保留任务。")
    owner = repo.split("/")[0].lower()
    marker = f"ACCEPT {run['id']} {digest}"
    # A later rejection supersedes an earlier sign-off for the same candidate.
    approved = False
    for comment in comments:
        if comment["user"]["login"].lower() != owner:
            continue
        for line in comment["body"].splitlines():
            if line.strip() == marker:
                approved = True
            if line.strip().startswith(f"REJECT {run['id']}"):
                approved = False
    if not approved:
        reasons.append("缺少仓库所有者在 #7 对本次运行和 ZIP 校验值的有效 ACCEPT 签字。")
    return reasons


def summary(title, lines):
    message = "## " + title + "\n\n" + "\n".join("- " + line for line in lines) + "\n"
    print(message)
    if os.getenv("GITHUB_STEP_SUMMARY"):
        with open(os.environ["GITHUB_STEP_SUMMARY"], "a", encoding="utf-8") as f:
            f.write(message)


def review(repo, run_id, operation, folder):
    if not re.fullmatch("[1-9][0-9]{0,19}", run_id) or operation not in ("check", "publish"):
        raise ValueError("Use the numeric CI run ID and check or publish")
    run = api(repo, f"actions/runs/{run_id}")
    if (run["path"] != WORKFLOW or run["head_repository"]["full_name"] != repo
            or str(run["id"]) != run_id or run["event"] not in ("push", "workflow_dispatch")
            or run["status"] != "completed" or run["conclusion"] != "success"):
        raise ValueError("Choose a completed, successful Night Bridge CI run from this repository")
    gh("run", "download", run_id, "--repo", repo, "-n", f"night-bridge-{run_id}", "--dir", str(folder))
    report, digest = package_info(folder, run)
    tasks = {n: api(repo, f"issues/{n}") for n in (6, 7, 8, 9)}
    pages = json.loads(gh("api", "--paginate", "--slurp",
                          f"repos/{repo}/issues/7/comments?per_page=100"))
    branches = api(repo, "git/matching-refs/heads/" + BRANCH)
    head = next((ref["object"]["sha"] for ref in branches if ref["ref"] == "refs/heads/" + BRANCH), None)
    held = blockers(repo, run, head, report, digest, tasks, [c for page in pages for c in page])
    if any(ref["ref"] == "refs/tags/" + VERSION for ref in api(repo, "git/matching-refs/tags/" + VERSION)):
        held.append(f"标签 {VERSION} 已存在，不覆盖已发布版本。")
    sha = run["head_sha"]
    details = [f"CI run {run_id} · {sha}", f"{report['mode']} · 模型 P95 {report['model_p95_ms']:.1f} ms",
               f"SHA256 {digest}"]
    if held:
        summary("HOLD · 暂缓发布", held + details)
        return 1 if operation == "publish" else 0
    if operation == "check":
        summary("READY · 验收齐全，尚未发布", details)
        return 0
    url = gh("release", "create", VERSION, str(folder / ZIP), str(folder / "SHA256SUMS"),
             "--repo", repo, "--target", sha, "--title", "Night Bridge " + VERSION,
             "--notes", "Medium · 夜桥栏杆覆盖率采样。含 40 帧 CPU 渲染回放和模拟耗时，无 GPU 实测。\n\n"
             + f"开发 #6 · 验收 #7 · [受测构建](https://github.com/{repo}/actions/runs/{run_id})\n\n"
             + "\n\n".join(details))
    summary("PUBLISHED · " + VERSION, [url] + details)
    return 0


if __name__ == "__main__":
    try:
        with tempfile.TemporaryDirectory() as directory:
            status = review(os.environ["GH_REPO"], os.environ["RUN_ID"], os.environ["OPERATION"],
                            Path(directory))
    except subprocess.CalledProcessError as err:
        summary("ERROR · GitHub 请求失败", ["检查运行 ID、权限、产物有效期及已存在的标签。"])
        print(err.stderr)
        raise SystemExit(1)
    raise SystemExit(status)
