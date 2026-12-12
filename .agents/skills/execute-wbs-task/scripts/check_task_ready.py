# -*- coding: utf-8 -*-
"""
Check DAG readiness of a specific Task ID or list all currently unblocked tasks from STATE.md.
Usage:
  python .agents/skills/execute-wbs-task/scripts/check_task_ready.py INF-003
  python .agents/skills/execute-wbs-task/scripts/check_task_ready.py --next
  python .agents/skills/execute-wbs-task/scripts/check_task_ready.py --owner "La Văn Hiến"
"""
import argparse
import re
import sys
from pathlib import Path

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")

ROOT = Path(__file__).resolve().parents[4]
STATE_PATH = ROOT / "STATE.md"

TASK_LINE_RE = re.compile(
    r"^- \[(?P<mark>[x\- ])\] \*\*(?P<id>[A-Z]+-\d+)\*\* \| (?P<name>.+?) \| `SP:(?P<sp>\d+)` \| `Owner:(?P<owner>[^`]+)` \| `Deps:(?P<deps>[^`]+)`"
)


def parse_state():
    tasks = {}
    current_wave = ""
    for line in STATE_PATH.read_text(encoding="utf-8").splitlines():
        if line.startswith("### Đợt "):
            current_wave = line.replace("### ", "").strip()
        m = TASK_LINE_RE.match(line.strip())
        if m:
            deps_raw = m.group("deps").strip()
            deps = [] if deps_raw == "None" else [d.strip() for d in deps_raw.split(",") if d.strip()]
            mark = m.group("mark")
            status = "Hoàn thành" if mark == "x" else ("Đang thực hiện" if mark == "-" else "Chưa thực hiện")
            tasks[m.group("id")] = {
                "id": m.group("id"),
                "name": m.group("name").strip(),
                "sp": int(m.group("sp")),
                "owner": m.group("owner").strip(),
                "deps": deps,
                "status": status,
                "wave": current_wave,
            }
    return tasks


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("task_id", nargs="?", help="Task ID to inspect (e.g. INF-003)")
    parser.add_argument("--next", action="store_true", help="List all unblocked tasks ready right now")
    parser.add_argument("--owner", type=str, help="Filter tasks by team member name")
    args = parser.parse_args()

    tasks = parse_state()
    done_ids = {tid for tid, t in tasks.items() if t["status"] == "Hoàn thành"}

    if args.task_id:
        tid = args.task_id.upper()
        if tid not in tasks:
            print(f"[ERROR] Không tìm thấy mã task '{tid}' trong STATE.md.")
            sys.exit(1)
        t = tasks[tid]
        missing = [d for d in t["deps"] if d not in done_ids]
        print(f"Task: {t['id']} — {t['name']}")
        print(f"  Đợt: {t['wave']} | Phụ trách: {t['owner']} | SP: {t['sp']} | Trạng thái hiện tại: {t['status']}")
        if t["status"] == "Hoàn thành":
            print("  Kết luận: ALREADY_DONE (Task này đã hoàn thành).")
        elif missing:
            print(f"  Kết luận: BLOCKED — Cần hoàn thành trước các task tiên quyết: {', '.join(missing)}")
            for m_id in missing:
                mt = tasks[m_id]
                print(f"    -> {m_id} ({mt['owner']}, {mt['status']}): {mt['name']}")
            sys.exit(2)
        else:
            print("  Kết luận: READY — Đã thỏa mãn 100% điều kiện tiên quyết, có thể triển khai ngay!")
        return

    candidates = [
        t for t in tasks.values()
        if t["status"] != "Hoàn thành"
        and (not args.owner or args.owner.lower() in t["owner"].lower())
    ]
    ready = [t for t in candidates if all(d in done_ids for d in t["deps"])]
    blocked = [t for t in candidates if not all(d in done_ids for d in t["deps"])]

    print(f"=== TASK SẴN SÀNG THỰC THI NGAY ({len(ready)} tasks) ===")
    for t in ready:
        print(f"  [READY] {t['id']} ({t['wave']} | {t['owner']} | {t['sp']} SP): {t['name']}")

    if args.owner and blocked:
        print(f"\n=== TASK ĐANG CHỜ TIÊN QUYẾT CỦA '{args.owner}' ({len(blocked)} tasks) ===")
        for t in blocked[:8]:
            miss = [d for d in t["deps"] if d not in done_ids]
            print(f"  [WAIT ] {t['id']} (chờ {', '.join(miss)}): {t['name']}")


if __name__ == "__main__":
    main()
