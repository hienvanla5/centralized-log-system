# -*- coding: utf-8 -*-
"""
Check DAG readiness AND print the full upstream context bundle for a Task ID:
  Task ID -> STATE.md (DAG) -> docs/wbs/tasks-*.md (Task Spec)
          -> docs/wbs/epics-and-backlog.md (Origin User Story + Parent Epic + Business Rules BR-*)
          -> docs/wbs/acceptance-criteria.md (Related TC-F / TC-NFR / AC Given-When-Then)
          -> Scoped local AGENTS.md & .agents/skills/*/SKILL.md to activate.

Usage:
  python .agents/skills/execute-wbs-task/scripts/check_task_ready.py STR-006
  python .agents/skills/execute-wbs-task/scripts/check_task_ready.py INF-002 --brief
  python .agents/skills/execute-wbs-task/scripts/check_task_ready.py --next
"""
import argparse
from collections import defaultdict
import re
import sys
from pathlib import Path

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")

ROOT = Path(__file__).resolve().parents[4]
STATE_PATH = ROOT / "STATE.md"
WBS_DIR = ROOT / "docs" / "wbs"

PREFIX_TO_TASK_FILE = {
    "INF": WBS_DIR / "tasks-infra-testing.md",
    "STR": WBS_DIR / "tasks-stream-worker.md",
    "API": WBS_DIR / "tasks-api-storage.md",
    "WEB": WBS_DIR / "tasks-web-dashboard.md",
}

TASK_LINE_RE = re.compile(
    r"^- \[(?P<mark>[x\- ])\] \*\*(?P<id>[A-Z]+-\d+)\*\* \| (?P<name>.+?) \| `SP:(?P<sp>\d+)` \| `Owner:(?P<owner>[^`]+)` \| `Deps:(?P<deps>[^`]+)`"
)


def split_md_row(line: str):
    """Split a Markdown table row safely respecting escaped pipes \\|."""
    inner = line.strip()
    if inner.startswith("|"):
        inner = inner[1:]
    if inner.endswith("|"):
        inner = inner[:-1]
    placeholder = "\x00PIPE\x00"
    parts = inner.replace("\\|", placeholder).split("|")
    return [p.replace(placeholder, "|").strip() for p in parts]


def strip_md(text: str) -> str:
    return text.replace("**", "").replace("`", "").strip()


def parse_state():
    tasks = {}
    unlocks = defaultdict(list)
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
            tid = m.group("id")
            tasks[tid] = {
                "id": tid,
                "name": m.group("name").strip(),
                "sp": int(m.group("sp")),
                "owner": m.group("owner").strip(),
                "deps": deps,
                "status": status,
                "wave": current_wave,
            }
            for d in deps:
                unlocks[d].append(tid)
    return tasks, unlocks


def parse_task_detail(task_id: str) -> dict:
    prefix = task_id.split("-")[0]
    fpath = PREFIX_TO_TASK_FILE.get(prefix)
    if not fpath or not fpath.exists():
        return {}
    lines = fpath.read_text(encoding="utf-8").splitlines()
    heading_prefix = f"### `{task_id}`"
    capture = False
    block = []
    for line in lines:
        if line.startswith(heading_prefix):
            capture = True
            block.append(line)
            continue
        if capture:
            if line.startswith("### `"):
                break
            block.append(line)
    if not block:
        return {}

    detail = {"file": str(fpath.relative_to(ROOT)), "raw_lines": [l for l in block if l.strip()]}
    joined = "\n".join(block)
    m_story = re.search(r"\*\*User Story:\*\* `([^`]+)`", joined)
    if m_story:
        detail["story_id"] = m_story.group(1)
    m_map = re.search(r"\*\*Ánh xạ Báo cáo:\*\* (.+)", joined)
    if m_map:
        detail["mapping"] = m_map.group(1).strip()
    m_paths = re.search(r"\*\*Tệp mục tiêu dự kiến:\*\* (.+)", joined)
    if m_paths:
        detail["paths"] = re.findall(r"`([^`]+)`", m_paths.group(1))
    return detail


def parse_epics_br_stories():
    fpath = WBS_DIR / "epics-and-backlog.md"
    if not fpath.exists():
        return {}, {}, {}
    lines = fpath.read_text(encoding="utf-8").splitlines()
    epics = {}
    brs = {}
    stories = {}

    section = ""
    current_sid = None
    for line in lines:
        if line.startswith("## 2. "):
            section = "epics"
            continue
        elif line.startswith("## 3. "):
            section = "brs"
            continue
        elif line.startswith("## 4. "):
            section = "backlog_table"
            continue
        elif line.startswith("## 5. "):
            section = "story_details"
            continue

        if section == "epics" and line.startswith("| `CSLA-"):
            cols = split_md_row(line)
            if len(cols) >= 6:
                eid = strip_md(cols[0])
                epics[eid] = {
                    "id": eid,
                    "name": strip_md(cols[1]),
                    "goal": cols[2],
                    "mapping": cols[3],
                    "dod": cols[4],
                    "priority": cols[5],
                }
        elif section == "brs" and line.startswith("| `BR-"):
            cols = split_md_row(line)
            if len(cols) >= 6:
                bid = strip_md(cols[0])
                rel_stories = [s.strip() for s in strip_md(cols[5]).split(",") if s.strip()]
                brs[bid] = {
                    "id": bid,
                    "name": strip_md(cols[1]),
                    "desc": cols[2],
                    "then": cols[3],
                    "guard": cols[4],
                    "stories": rel_stories,
                }
        elif section == "story_details":
            m_sh = re.match(r"^### `([^`]+)` — (.+)$", line)
            if m_sh:
                current_sid = m_sh.group(1)
                stories[current_sid] = {"id": current_sid, "title": m_sh.group(2).strip(), "lines": []}
            elif current_sid and line.startswith("- **"):
                stories[current_sid]["lines"].append(line)

    # Extract epic_id and explicit BR codes inside each story
    for sid, sdata in stories.items():
        joined = "\n".join(sdata["lines"])
        m_ep = re.search(r"\*\*Epic gốc:\*\* `([^`]+)`", joined)
        sdata["epic_id"] = m_ep.group(1) if m_ep else ""
        m_rules = re.search(r"\*\*Quy tắc liên quan \(Business Rules\):\*\* (.+)", joined)
        sdata["br_codes"] = re.findall(r"BR-\d+", m_rules.group(1)) if m_rules else []
        m_map = re.search(r"\*\*Ánh xạ Báo cáo.*?:\*\* (.+)", joined)
        sdata["mapping"] = m_map.group(1).strip() if m_map else ""

    return epics, brs, stories


def parse_acceptance_criteria():
    fpath = WBS_DIR / "acceptance-criteria.md"
    if not fpath.exists():
        return []
    acs = []
    for line in fpath.read_text(encoding="utf-8").splitlines():
        if line.startswith("| **`"):
            cols = split_md_row(line)
            if len(cols) >= 7:
                ac_id = strip_md(cols[0])
                story_id = strip_md(cols[1])
                acs.append({
                    "id": ac_id,
                    "short_code": ac_id.split(" ")[0].strip(),
                    "story_id": story_id,
                    "type": cols[2],
                    "given": cols[3],
                    "when": cols[4],
                    "then": cols[5],
                    "test_data": strip_md(cols[6]),
                })
    return acs


def resolve_local_agents_and_skills(task_id: str, paths: list) -> tuple[list, list]:
    agents = ["AGENTS.md"]
    skills = [".agents/skills/execute-wbs-task/SKILL.md"]
    joined_paths = " ".join(paths)
    prefix = task_id.split("-")[0]

    folder_checks = [
        ("infra/", "infra/AGENTS.md", ".agents/skills/docker-infra-ops/SKILL.md"),
        ("docker-compose.yml", "infra/AGENTS.md", ".agents/skills/docker-infra-ops/SKILL.md"),
        ("shared/", "shared/AGENTS.md", None),
        ("apps/log-generator/", "apps/log-generator/AGENTS.md", ".agents/skills/ch5-benchmark-verify/SKILL.md"),
        ("apps/alert-service/", "apps/alert-service/AGENTS.md", ".agents/skills/nestjs-service-scaffold/SKILL.md"),
        ("apps/log-worker-service/", "apps/log-worker-service/AGENTS.md", ".agents/skills/nestjs-service-scaffold/SKILL.md"),
        ("apps/api-service/", "apps/api-service/AGENTS.md", ".agents/skills/nestjs-service-scaffold/SKILL.md"),
        ("apps/web-dashboard/", "apps/web-dashboard/AGENTS.md", ".agents/skills/csla-soft-ui/SKILL.md"),
        ("scripts/verify-ch5", "infra/AGENTS.md", ".agents/skills/ch5-benchmark-verify/SKILL.md"),
    ]
    for marker, ag, sk in folder_checks:
        if marker in joined_paths:
            if ag and ag not in agents:
                agents.append(ag)
            if sk and sk not in skills:
                skills.append(sk)

    if prefix == "WEB" and ".agents/skills/csla-soft-ui/SKILL.md" not in skills:
        skills.append(".agents/skills/csla-soft-ui/SKILL.md")
    if prefix == "INF" and int(task_id.split("-")[1]) >= 13:
        if ".agents/skills/ch5-benchmark-verify/SKILL.md" not in skills:
            skills.append(".agents/skills/ch5-benchmark-verify/SKILL.md")

    return agents, skills


def print_full_context(task_id: str, tasks: dict, unlocks: dict, done_ids: set, brief: bool):
    t = tasks[task_id]
    missing = [d for d in t["deps"] if d not in done_ids]

    print("=" * 78)
    print(f"[1] TRẠNG THÁI LỘ TRÌNH (DAG GATE): {t['id']} — {t['name']}")
    print("=" * 78)
    print(f"  Đợt        : {t['wave']}")
    print(f"  Phụ trách  : {t['owner']} | Story Point: {t['sp']} | Trạng thái: {t['status']}")
    print(f"  Phụ thuộc  : {', '.join(t['deps']) if t['deps'] else 'Không'}")
    print(f"  Mở khóa cho: {', '.join(unlocks[task_id]) if unlocks[task_id] else 'Điểm cuối / Nghiệm thu'}")

    exit_code = 0
    if t["status"] == "Hoàn thành":
        print("  KẾT LUẬN   : ALREADY_DONE (Task này đã hoàn thành).")
    elif missing:
        print(f"  KẾT LUẬN   : BLOCKED — Thiếu task tiên quyết: {', '.join(missing)}")
        for m_id in missing:
            mt = tasks[m_id]
            print(f"    -> Cần làm trước {m_id} ({mt['status']}): {mt['name']}")
        exit_code = 2
    else:
        print("  KẾT LUẬN   : READY — Đã thỏa mãn 100% điều kiện tiên quyết, sẵn sàng triển khai!")

    if brief:
        sys.exit(exit_code)

    detail = parse_task_detail(task_id)
    epics, brs, stories = parse_epics_br_stories()
    acs = parse_acceptance_criteria()

    print(f"\n[2] ĐẶC TẢ CÔNG VIỆC ({detail.get('file', 'docs/wbs/tasks-*.md')})")
    print("-" * 78)
    for l in detail.get("raw_lines", [])[1:]:
        print(f"  {l}")

    story_id = detail.get("story_id", "")
    story = stories.get(story_id)
    if story:
        epic = epics.get(story.get("epic_id", ""))
        print(f"\n[3] USER STORY GỐC & EPIC (docs/wbs/epics-and-backlog.md)")
        print("-" * 78)
        print(f"  Story: {story['id']} — {story['title']}")
        for l in story["lines"]:
            print(f"  {l}")
        if epic:
            print(f"  >> Epic DoD ({epic['id']}): {epic['dod']}")

    # Resolve all related Business Rules (by Story's BR codes OR reverse lookup from BR table)
    br_codes = set(story.get("br_codes", [])) if story else set()
    for bid, bdata in brs.items():
        if story_id and story_id in bdata["stories"]:
            br_codes.add(bid)

    print(f"\n[4] QUY TẮC NGHIỆP VỤ & KIẾN TRÚC LIÊN QUAN ({len(br_codes)} quy tắc)")
    print("-" * 78)
    if br_codes:
        for bid in sorted(br_codes, key=lambda x: int(x.split("-")[1])):
            b = brs.get(bid)
            if b:
                print(f"  • [{b['id']}] {b['name']}")
                print(f"      - Bắt buộc (Then) : {b['then']}")
                print(f"      - Bảo vệ (Guard)  : {b['guard']}")
    else:
        print("  (Tuân thủ các bất biến toàn cục trong AGENTS.md)")

    # Resolve all related Acceptance Criteria / Test Cases (by Story ID OR cited TC/AC code)
    cited_text = " ".join([
        detail.get("mapping", ""),
        story.get("mapping", "") if story else "",
        t["name"],
    ])
    cited_codes = set(re.findall(r"(?:TC-F\d+|TC-NFR\d+|CSLA-\d+-AC-\d+)", cited_text))
    matched_acs = []
    seen_ac = set()
    for ac in acs:
        if ac["id"] in seen_ac:
            continue
        if (story_id and ac["story_id"] == story_id) or (ac["short_code"] in cited_codes):
            matched_acs.append(ac)
            seen_ac.add(ac["id"])

    print(f"\n[5] TIÊU CHÍ CHẤP NHẬN & TEST CASES LIÊN QUAN ({len(matched_acs)} tiêu chí)")
    print("-" * 78)
    if matched_acs:
        for ac in matched_acs:
            print(f"  • [{ac['id']}] ({ac['type']})")
            print(f"      - Given    : {ac['given']}")
            print(f"      - When     : {ac['when']}")
            print(f"      - Then     : {ac['then']}")
            print(f"      - Test Data: {ac['test_data']}")
    else:
        print("  (Kiểm chứng theo Cổng kiểm chứng Verification Gate & Epic DoD ở trên)")

    agents, skills = resolve_local_agents_and_skills(task_id, detail.get("paths", []))
    print("\n[6] TỆP QUY TẮC CỤC BỘ & SKILLS BẮT BUỘC ĐỌC TRƯỚC KHI CODE")
    print("-" * 78)
    print(f"  • AGENTS.md : {', '.join(agents)}")
    print(f"  • SKILL.md  : {', '.join(skills)}")
    print("=" * 78)
    sys.exit(exit_code)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("task_id", nargs="?", help="Task ID to inspect (e.g. INF-002, STR-006, WEB-004)")
    parser.add_argument("--next", action="store_true", help="List all unblocked tasks ready right now")
    parser.add_argument("--brief", action="store_true", help="Only print DAG readiness without full context bundle")
    args = parser.parse_args()

    tasks, unlocks = parse_state()
    done_ids = {tid for tid, t in tasks.items() if t["status"] == "Hoàn thành"}

    if args.task_id:
        tid = args.task_id.upper()
        if tid not in tasks:
            print(f"[ERROR] Không tìm thấy mã task '{tid}' trong STATE.md.")
            sys.exit(1)
        print_full_context(tid, tasks, unlocks, done_ids, brief=args.brief)
        return

    ready = [
        t for t in tasks.values()
        if t["status"] != "Hoàn thành" and all(d in done_ids for d in t["deps"])
    ]
    print(f"=== TASK SẴN SÀNG THỰC THI NGAY ({len(ready)} tasks) ===")
    for t in ready:
        print(f"  [READY] {t['id']} ({t['wave']} | {t['sp']} SP): {t['name']}")


if __name__ == "__main__":
    main()
