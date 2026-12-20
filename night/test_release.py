"""Run the full gate with a local archive and a fake GitHub boundary."""
import hashlib
import io
import json
from contextlib import redirect_stdout
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch
import zipfile

import release as rel
from build_report import model


class ReleaseTest(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.dir = Path(tmp.name)
        self.repo, self.sha, self.run_id = "owner/demo", "a" * 40, "7531"
        self.run = dict(id=7531, path=rel.WORKFLOW, head_repository={"full_name": self.repo},
                        head_branch=rel.BRANCH, head_sha=self.sha, event="push",
                        status="completed", conclusion="success")
        self.head = {"ref": "refs/heads/" + rel.BRANCH, "object": {"sha": self.sha}}
        self.tasks = {n: dict(state="closed", state_reason="completed", assignees=[{}],
                              milestone={"number": 2}) for n in (6, 7, 8)}
        self.tasks[9] = {"state": "open", "milestone": None}
        self.tags, self.published = [], []
        report = dict(mode="Coverage", frames=40, measurement="synthetic-frame-time",
                      model_p95_ms=14.542, passed=True, commit=self.sha, run=self.run_id)
        archive = self.dir / rel.ZIP
        with zipfile.ZipFile(archive, "w") as z:
            for name in ("NightBridge.exe", "Coverage.png", "index.html", "HOWTO.txt", "Coverage.csv"):
                z.writestr(name, b"test fixture")
            z.writestr("report.json", json.dumps(report))
        digest = hashlib.sha256(archive.read_bytes()).hexdigest()
        (self.dir / "SHA256SUMS").write_text(f"{digest}  {rel.ZIP}\n")
        self.comments = [{"user": {"login": "Owner"}, "body": "ACCEPT 7531 " + digest}]

    def mock_gh(self, *args):
        if args[:2] == ("run", "download"):
            self.assertIn("night-bridge-7531", args)
            return ""
        if args[:2] == ("release", "create"):
            self.published.append(args)
            return "https://example.org/release"
        path = args[-1].split(self.repo + "/")[1]
        content = {"actions/runs/7531": self.run, "issues/7/comments?per_page=100": [self.comments],
                   "git/matching-refs/heads/" + rel.BRANCH: [self.head],
                   "git/matching-refs/tags/" + rel.VERSION: self.tags,
                   **{f"issues/{n}": task for n, task in self.tasks.items()}}
        return json.dumps(content[path])

    def review(self, operation="publish"):
        output = io.StringIO()
        with patch.object(rel, "gh", side_effect=self.mock_gh), redirect_stdout(output), \
                patch.dict("os.environ", {"GITHUB_STEP_SUMMARY": ""}):
            result = rel.review(self.repo, self.run_id, operation, self.dir)
        return result, output.getvalue()

    def test_ready_then_publish_same_archive(self):
        self.assertIn("READY", self.review("check")[1])
        self.assertEqual(self.published, [])
        self.assertIn("PUBLISHED", self.review()[1])
        args, = self.published
        self.assertEqual(args[3], str(self.dir / rel.ZIP))
        self.assertEqual(args[args.index("--target") + 1], self.sha)

    def test_unapproved(self):
        self.comments[0]["user"]["login"] = "someone"
        self.assertIn("HOLD", self.review("check")[1])
        self.assertEqual(self.review()[0], 1)
        self.assertEqual(self.published, [])

    def test_rejected_after_approval(self):
        self.comments.append({"user": {"login": "Owner"}, "body": "REJECT 7531"})
        self.assertEqual(self.review()[0], 1)

    def test_older_approval(self):
        self.comments[0]["body"] = "ACCEPT 7531 " + "0" * 64
        self.assertEqual(self.review()[0], 1)

    def test_stale_head(self):
        self.head["object"]["sha"] = "b" * 40
        self.assertEqual(self.review()[0], 1)

    def test_out_of_scope_issue(self):
        self.tasks[9]["milestone"] = {"number": 2}
        self.assertEqual(self.review()[0], 1)

    def test_unfinished(self):
        self.tasks[7]["state"] = "open"
        self.assertEqual(self.review()[0], 1)

    def test_already_published(self):
        self.tags.append({"ref": "refs/tags/v2.4.1"})
        self.assertEqual(self.review()[0], 1)

    def test_tampered_zip(self):
        (self.dir / rel.ZIP).write_bytes(b"changed")
        with self.assertRaises(ValueError):
            self.review()

    def test_failed_ci(self):
        self.run["conclusion"] = "failure"
        with self.assertRaises(ValueError):
            self.review()

    def test_unrelated_workflow(self):
        self.run["path"] = "other.yml"
        with self.assertRaises(ValueError):
            self.review()

    def test_three_costs(self):
        self.assertEqual([round(model(m)[1], 1) for m in ("Full", "Point", "Coverage")],
                         [20.8, 14.1, 14.5])


if __name__ == "__main__":
    unittest.main()
