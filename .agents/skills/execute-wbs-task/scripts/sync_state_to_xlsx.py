# -*- coding: utf-8 -*-
"""
Update task statuses in STATE.md, recompute STATE.md progress dashboard & unblocked queue,
and synchronize statuses + badge styling directly to:
docs/Kế hoạch triển khai demo chương trình - CSLA.xlsx

Usage:
  python .agents/skills/execute-wbs-task/scripts/sync_state_to_xlsx.py
  python .agents/skills/execute-wbs-task/scripts/sync_state_to_xlsx.py --set INF-002=in_progress
  python .agents/skills/execute-wbs-task/scripts/sync_state_to_xlsx.py --set INF-002=done --note "Đã khởi tạo workspaces"
"""
import argparse
from collections import defaultdict
from datetime import datetime
import re
import sys
from pathlib import Path
import openpyxl
from openpyxl.styles import Font, PatternFill, Alignment

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")

ROOT = Path(__file__).resolve().parents[4]
STATE_PATH = ROOT / "STATE.md"
XLSX_PATH = ROOT / "docs" / "Kế hoạch triển khai demo chương trình - CSLA.xlsx"

TASK_LINE_RE = re.compile(
    r"^- \[(?P<mark>[x\- ])\] \*\*(?P<id>[A-Z]+-\d+)\*\* \| (?P<name>.+?) \| `SP:(?P<sp>\d+)` \| `Owner:(?P<owner>[^`]+)` \| `Deps:(?P<deps>[^`]+)`"
)

MAP_ARG_TO_MARK = {
    "done": "x",
    "completed": "x",
    "hoan_thanh": "x",
    "in_progress": "-",
    "doing": "-",
    "dang_lam": "-",
    "todo": " ",
    "pending": " ",
}

MARK_TO_EXCEL = {
    "x": ("Hoàn thành", "D1E7DD", "0F5132", True),
    "-": ("Đang thực hiện", "CFE2FF", "084298", True),
    " ": ("Chưa thực hiện", "EFEFEF", "495057", False),
}

MEMBERS_ORDER = [
    "Vũ Anh Minh",
    "Nguyễn Trung Hiếu",
    "Nguyễn Văn Nghiệp",
    "Dương Việt Nam",
    "La Văn Hiến",
]


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--set", action="append", default=[], help="TASK_ID=done|in_progress|todo")
    parser.add_argument("--note", type=str, default="", help="Audit log note when marking task done")
    args = parser.parse_args()

    updates = {}
    for item in args.set:
        if "=" not in item:
            raise SystemExit(f"Invalid --set format '{item}'. Expected TASK_ID=done|in_progress|todo")
        tid, st = item.split("=", 1)
        st_key = st.strip().lower()
        if st_key not in MAP_ARG_TO_MARK:
            raise SystemExit(f"Unknown status '{st}'. Allowed: done, in_progress, todo")
        updates[tid.strip().upper()] = MAP_ARG_TO_MARK[st_key]

    raw_text = STATE_PATH.read_text(encoding="utf-8")
    lines = raw_text.splitlines()

    # 1. Apply checkbox updates and parse all 64 tasks in order
    tasks = []
    unlocks = defaultdict(list)
    current_wave_num = 0
    current_wave_title = ""

    new_lines = []
    for line in lines:
        if line.startswith("### Đợt "):
            current_wave_title = line.replace("### ", "").strip()
            m_w = re.match(r"Đợt (\d+)", current_wave_title)
            current_wave_num = int(m_w.group(1)) if m_w else 0
        m = TASK_LINE_RE.match(line.strip())
        if m:
            tid = m.group("id")
            mark = updates.get(tid, m.group("mark"))
            name = m.group("name").strip()
            sp = int(m.group("sp"))
            owner = m.group("owner").strip()
            deps_raw = m.group("deps").strip()
            deps = [] if deps_raw == "None" else [d.strip() for d in deps_raw.split(",") if d.strip()]
            for d in deps:
                unlocks[d].append(tid)
            tasks.append({
                "id": tid,
                "mark": mark,
                "name": name,
                "sp": sp,
                "owner": owner,
                "deps": deps,
                "wave_num": current_wave_num,
                "wave_title": current_wave_title,
            })
            line = f"- [{mark}] **{tid}** | {name} | `SP:{sp}` | `Owner:{owner}` | `Deps:{deps_raw}`"
        new_lines.append(line)

    unknown = set(updates.keys()) - {t["id"] for t in tasks}
    if unknown:
        raise SystemExit(f"Unknown Task ID(s): {', '.join(sorted(unknown))}")

    # 2. Recompute summary metrics, active wave, member table, and next unblocked queue
    done_tasks = [t for t in tasks if t["mark"] == "x"]
    done_ids = {t["id"] for t in done_tasks}
    incomplete_waves = sorted({t["wave_title"] for t in tasks if t["mark"] != "x"})
    active_stage = incomplete_waves[0] if incomplete_waves else "Hoàn tất toàn bộ 10 Đợt (100%)"
    today_str = datetime.now().strftime("%Y-%m-%d %H:%M")

    ready_tasks = [
        t for t in tasks
        if t["mark"] != "x" and all(d in done_ids for d in t["deps"])
    ]

    # Rebuild Section 1 & Section 2 cleanly while preserving Section 3 & Section 4
    sec3_idx = next(i for i, l in enumerate(new_lines) if l.startswith("## 3. Danh sách Kiểm soát"))
    sec3_and_4 = new_lines[sec3_idx:]

    if args.note and updates:
        changed_ids = ", ".join(f"`{k}`" for k in updates.keys())
        sec3_and_4.append(f"| {today_str} | {changed_ids} | Agent / Dev | {args.note} |")

    header_block = [
        "# STATE.md — Bảng Điều Khiển Trạng Thái Lộ Trình Triển Khai Demo CSLA",
        "",
        "> **Vai trò của file này:** Là nguồn sự thật duy nhất (Single Source of Truth) kiểm soát tiến độ thi công mã nguồn giữa Người dùng và Coding Agent.",
        "> **Quy tắc bắt buộc cho Agent:** Trước khi code bất kỳ task nào, phải đọc file này để kiểm tra task tiên quyết (`Depends on`). Khi bắt đầu một task, đổi trạng thái sang `[-] Đang thực hiện`; sau khi chạy PASS cổng kiểm chứng, đổi sang `[x] Hoàn thành`, cập nhật bảng tiến độ và chạy script đồng bộ Excel.",
        "",
        "## 1. Trạng thái Hiện tại (Current Snapshot)",
        "",
        "- **Đề tài:** Hệ thống phân tích log máy chủ tập trung (CSLA — Mã đề tài: `78219`)",
        f"- **Giai đoạn đang mở:** `{active_stage}`",
        f"- **Tổng tiến độ:** **`{len(done_tasks)} / {len(tasks)} Tasks`** (`{len(done_tasks)/len(tasks)*100:.1f}%`) | **`{sum(t['sp'] for t in done_tasks)} / {sum(t['sp'] for t in tasks)} Story Points`** (`{sum(t['sp'] for t in done_tasks)/sum(t['sp'] for t in tasks)*100:.1f}%`)",
        f"- **Cập nhật lần cuối:** `{today_str}`",
        "",
        "### Tiến độ theo 5 Thành viên Nhóm",
        "",
        "| Thành viên | Tổng Task | Hoàn thành | Đang làm | Chưa làm | Story Point (Xong / Tổng) | Tỷ trọng nhóm |",
        "| :--- | :---: | :---: | :---: | :---: | :---: | :---: |",
    ]
    for m_name in MEMBERS_ORDER:
        mt = [t for t in tasks if t["owner"] == m_name]
        md = [t for t in mt if t["mark"] == "x"]
        mp = [t for t in mt if t["mark"] == "-"]
        mu = [t for t in mt if t["mark"] == " "]
        header_block.append(
            f"| **{m_name}** | {len(mt)} | {len(md)} | {len(mp)} | {len(mu)} | `{sum(t['sp'] for t in md)} / {sum(t['sp'] for t in mt)} SP` | 20.0% |"
        )

    header_block.extend([
        "",
        "---",
        "",
        "## 2. Hàng đợi Task Sẵn sàng Thực thi Ngay (Next Unblocked Tasks)",
        "",
        "Các task dưới đây đã thỏa mãn **100% điều kiện tiên quyết** và có thể giao cho Agent thực hiện ngay lập tức:",
        "",
        "| Mã Task | Đợt | Tên công việc | Phụ trách | SP | Mở khóa tiếp cho |",
        "| :---: | :-: | :--- | :--- | :-: | :--- |",
    ])
    if ready_tasks:
        for t in ready_tasks:
            unl = ", ".join(f"`{u}`" for u in unlocks[t["id"]]) if unlocks[t["id"]] else "Nghiệm thu cuối"
            st_tag = " *(Đang làm)*" if t["mark"] == "-" else ""
            t_name_esc = t['name'].replace('|', '\\|')
            header_block.append(
                f"| **`{t['id']}`** | Đợt {t['wave_num']} | {t_name_esc}{st_tag} | {t['owner']} | {t['sp']} | {unl} |"
            )
    else:
        header_block.append("| *(Trống)* | - | Toàn bộ 64/64 Tasks đã hoàn thành! | Cả nhóm | 0 | Sẵn sàng bảo vệ |")

    header_block.extend(["", "---", ""])
    STATE_PATH.write_text("\n".join(header_block + sec3_and_4) + "\n", encoding="utf-8")

    # 3. Sync statuses directly to Excel workbook
    if XLSX_PATH.exists():
        mark_by_id = {t["id"]: t["mark"] for t in tasks}
        wb = openpyxl.load_workbook(XLSX_PATH)
        synced_cells = 0
        for sname in ["Tasks - Infra & Testing", "Tasks - Stream & Worker", "Tasks - API & Storage", "Tasks - Web Dashboard"]:
            if sname not in wb.sheetnames:
                continue
            ws = wb[sname]
            for r in range(2, ws.max_row + 1):
                tid = ws.cell(r, 3).value
                if tid in mark_by_id:
                    label, bg, fg, bold = MARK_TO_EXCEL[mark_by_id[tid]]
                    c = ws.cell(r, 13)
                    c.value = label
                    c.fill = PatternFill(fill_type="solid", start_color=bg, end_color=bg)
                    c.font = Font(name="Times New Roman", size=10, bold=bold, color=fg)
                    c.alignment = Alignment(horizontal="center", vertical="center", wrap_text=True)
                    synced_cells += 1
        try:
            wb.save(XLSX_PATH)
            print(f"[OK] Đã cập nhật STATE.md ({len(done_tasks)}/{len(tasks)} tasks xong) và đồng bộ {synced_cells} dòng sang Excel.")
        except PermissionError:
            print(
                f"[OK] Đã cập nhật STATE.md ({len(done_tasks)}/{len(tasks)} tasks xong). "
                f"[WARN] File '{XLSX_PATH.name}' đang mở trong Microsoft Excel nên tạm hoãn ghi .xlsx (hãy đóng Excel rồi chạy lại script này để đồng bộ)."
            )
    else:
        print(f"[OK] Đã cập nhật STATE.md ({len(done_tasks)}/{len(tasks)} tasks xong). Không tìm thấy file Excel để đồng bộ.")


if __name__ == "__main__":
    main()
