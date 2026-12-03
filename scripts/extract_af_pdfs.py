#!/usr/bin/env python3
"""Extract JUPAS AF median/LQ/UQ from dumped PDF text (2023–2025)."""
from __future__ import annotations

import json
import re
from collections import defaultdict
from pathlib import Path

YEARS = list(range(2016, 2026))
TEXT_DIR = Path("/tmp/jupas-af")
OUT = Path("/agent/repos/wyy-jupas-simulator/src/data/extracted_af.json")

UNI_ORDER = [
    ("CityU", ["City University of Hong Kong"]),
    ("HKBU", ["Hong Kong Baptist University"]),
    ("Lingnan", ["Lingnan University", "Lin gnan University", "Ling nan University"]),
    ("CUHK", ["The Chinese University of Hong Kong"]),
    ("EdUHK", ["The Education University of Hong Kong"]),
    ("PolyU", ["The Hong Kong Polytechnic University"]),
    ("HKUST", ["The Hong Kong University of Science and Technology"]),
    ("HKU", ["The University of Hong Kong"]),
    ("HKMU", ["Hong Kong Metropolitan University", "The Open University of Hong Kong", "Open University of Hong Kong"]),
]

UNI_FULL = {
    "CityU": "City University of Hong Kong",
    "HKBU": "Hong Kong Baptist University",
    "Lingnan": "Lingnan University",
    "CUHK": "The Chinese University of Hong Kong",
    "EdUHK": "The Education University of Hong Kong",
    "PolyU": "The Hong Kong Polytechnic University",
    "HKUST": "The Hong Kong University of Science and Technology",
    "HKU": "The University of Hong Kong",
    "HKMU": "Hong Kong Metropolitan University",
}

SCALE_NOTES = {
    "CityU": "CityU published weighted score (conversion may be 5**=8.5 from 2024/25 materials).",
    "HKBU": "HKBU best-5 weighted mean from JUPAS AF PDF.",
    "Lingnan": "Lingnan any best 5; 5**=7…1=1.",
    "CUHK": "CUHK programme-weighted total from JUPAS AF PDF (often 5**=8.5 scale).",
    "EdUHK": "EdUHK best 5 excluding CSD; 5**=7…1=1.",
    "PolyU": "PolyU institution weighted admission score (not raw Best 5).",
    "HKUST": "HKUST weighted Best 5 (+6th bonus) from JUPAS AF PDF.",
    "HKU": "HKU main selection principle score from JUPAS AF PDF.",
    "HKMU": "HKMU programme-weighted best 5 from JUPAS AF PDF.",
}


def split_sections(text: str) -> dict[str, str]:
    hits: list[tuple[int, str]] = []
    for short, markers in UNI_ORDER:
        for m in markers:
            idx = text.find(m)
            if idx >= 0:
                hits.append((idx, short))
                break
    hits.sort()
    sections: dict[str, str] = {}
    for i, (start, short) in enumerate(hits):
        end = hits[i + 1][0] if i + 1 < len(hits) else len(text)
        chunk = text[start:end]
        if short not in sections or len(chunk) > len(sections[short]):
            sections[short] = chunk
    return sections


def clean_name(name: str) -> str:
    name = re.sub(r"\s+", " ", name).strip(" -–—|\t")
    return name[:160]


def first_score_pair(text: str, lo: float = 8.0, hi: float = 80.0) -> tuple[float | None, float | None]:
    """Return (median-like, lq-like) from first plausible number pair."""
    for a, b in re.findall(r"(?<![.\d])(\d{1,3}(?:\.\d+)?)\s+(\d{1,3}(?:\.\d+)?)(?!\d)", text):
        fa, fb = float(a), float(b)
        if lo <= fa <= hi and lo <= fb <= hi:
            if fa >= fb:
                return fa, fb
            return fb, fa
    return None, None


def chunk_by_code(section: str) -> list[tuple[str, str, str]]:
    """Return list of (code, preceding_text, following_text)."""
    parts = re.split(r"(JS\d{4})", section)
    out = []
    i = 1
    while i < len(parts) - 1:
        code = parts[i]
        pre = parts[i - 1][-200:]
        body = parts[i + 1][:800]
        out.append((code, pre, body))
        i += 2
    return out


def name_from_pre_body(pre: str, body: str) -> str:
    # Prefer lines after the code
    for ln in body.splitlines():
        s = ln.strip()
        if not s:
            continue
        if re.match(
            r"^(Best|Score|Median|Lower|Upper|Mean|HKDSE|Main|New Programme|Weighted|"
            r"Admission|Elective|CHIN|ENGL|MATH|CSD|1\.|2:|3 core|4 core|\(x|\d)",
            s,
            re.I,
        ):
            break
        if len(s) >= 6 and re.search(r"[A-Za-z]", s):
            return clean_name(s)
    # fallback: text before code
    pre_lines = [ln.strip() for ln in pre.splitlines() if ln.strip()]
    for s in reversed(pre_lines):
        if len(s) >= 6 and re.search(r"[A-Za-z]", s) and not s.startswith("JS"):
            return clean_name(s)
    return ""


def parse_generic(section: str, lo: float = 8.0, hi: float = 80.0) -> list[dict]:
    rows = []
    for code, pre, body in chunk_by_code(section):
        name = name_from_pre_body(pre, body) or code
        med = lq = uq = None
        m = re.search(r"Median\s+(\d+(?:\.\d+)?)", body, re.I)
        if m and lo <= float(m.group(1)) <= hi:
            med = float(m.group(1))
        m = re.search(r"Lower\s*Quartile\s+(\d+(?:\.\d+)?)", body, re.I)
        if m and lo <= float(m.group(1)) <= hi:
            lq = float(m.group(1))
        m = re.search(r"Upper\s*Quartile\s+(\d+(?:\.\d+)?)", body, re.I)
        if m and lo <= float(m.group(1)) <= hi:
            uq = float(m.group(1))
        if med is None and lq is None:
            med, lq = first_score_pair(body, lo, hi)
        if med is not None or lq is not None or uq is not None:
            rows.append({"jupasCode": code, "name": name, "median": med, "lq": lq, "uq": uq})
    return rows


def parse_hkust(section: str) -> list[dict]:
    """Parse HKUST Highest / Median / LQ — never treat Highest Attainable as median."""
    by_code: dict[str, dict] = {}

    def put(code: str, name: str, median: float | None, lq: float | None, highest: float | None = None):
        if median is None and lq is None:
            return
        if highest is not None and median is not None and abs(median - highest) < 1e-6:
            return
        if median is not None and median <= 8:
            return
        if lq is not None and lq <= 8 and (median is None or median <= 8):
            return
        if median is not None and lq is not None and lq > median:
            median, lq = lq, median
        row = {
            "jupasCode": code,
            "name": clean_name(name) or code,
            "median": median,
            "lq": lq,
            "uq": None,
        }
        prev = by_code.get(code)
        if prev is None:
            by_code[code] = row
            return

        def quality(r: dict) -> int:
            s = 0
            if r["median"] is not None:
                s += 2
            if r["lq"] is not None:
                s += 2
            if r["median"] and r["lq"] and r["median"] >= r["lq"]:
                s += 1
            if r["name"] and r["name"] != code and not r["name"].startswith("JS"):
                s += 1
            return s

        if quality(row) >= quality(prev):
            by_code[code] = row

    codes = list(re.finditer(r"\b(JS\d{4})\b", section))
    for i, m in enumerate(codes):
        code = m.group(1)
        start = m.end()
        end = codes[i + 1].start() if i + 1 < len(codes) else min(len(section), start + 500)
        window = section[start:end]
        name_m = re.search(
            r"([A-Za-z][A-Za-z0-9 &/(),.'+\-]{3,90}?)(?=\s+\d{2,}(?:\.\d+)?\s+\d|\s*$|\n)",
            window.replace("\n", " "),
        )
        name = name_m.group(1).strip() if name_m else ""

        floats = [float(x) for x in re.findall(r"\d+(?:\.\d+)?", window)]
        picked = False
        for j in range(len(floats) - 2):
            fa, fb, fc = floats[j], floats[j + 1], floats[j + 2]
            if 40 <= fa <= 95 and 12 <= fb <= 80 and 12 <= fc <= 80 and fa + 0.01 >= fb >= fc - 0.01:
                put(code, name, fb, fc, highest=fa)
                picked = True
                break
        if picked:
            continue

        med = lq = None
        med_m = re.search(
            r"MEDIAN\s+((?:[0-9*]+|\-)\s+){3,10}?(\d{2}(?:\.\d+)?)\b",
            window,
            re.I,
        )
        if med_m:
            med = float(med_m.group(2))
        lq_m = re.search(
            r"LOWER(?:\s*QUARTILE)?\s+((?:[0-9*]+|\-)\s+){3,10}?(\d{2}(?:\.\d+)?)\b",
            window,
            re.I,
        )
        if lq_m:
            lq = float(lq_m.group(2))

        if med is None:
            for line in window.splitlines()[:6]:
                nums = [float(x) for x in re.findall(r"\d+(?:\.\d+)?", line)]
                grades = [x for x in nums if x <= 8.5]
                weighted = [x for x in nums if x >= 12]
                if len(grades) >= 4 and weighted:
                    med = weighted[-1]
                    break
        if lq is None:
            seen = False
            for line in window.splitlines()[:8]:
                nums = [float(x) for x in re.findall(r"\d+(?:\.\d+)?", line)]
                grades = [x for x in nums if x <= 8.5]
                weighted = [x for x in nums if x >= 12]
                if len(grades) >= 4 and weighted:
                    if not seen:
                        seen = True
                        continue
                    lq = weighted[-1]
                    break

        if med is not None or lq is not None:
            put(code, name, med, lq)

    return list(by_code.values())


def parse_hku(section: str) -> list[dict]:
    rows = []
    # Codes may appear as 6004 without JS
    for m in re.finditer(
        r"(?:JS)?(\d{4})\s+(Bachelor[^\n]{4,100}|BSc[^\n]{4,80}|BA[^\n]{4,80}|BBA[^\n]{4,80}|BEng[^\n]{4,80}|BEd[^\n]{4,80}|LLB[^\n]{4,80}|Master[^\n]{4,80})",
        section,
    ):
        code = "JS" + m.group(1)
        name = clean_name(m.group(2))
        start = m.end()
        window = section[start : start + 220].replace("\n", " ")
        if re.search(r"Insufficient Reference Data", window, re.I):
            rows.append({"jupasCode": code, "name": name, "median": None, "lq": None, "uq": None})
            continue
        nums = re.findall(r"(\d+(?:\.\d+)?)", window)
        floats = [float(x) for x in nums if 8 <= float(x) <= 70]
        if len(floats) >= 3:
            uq, med, lq = floats[0], floats[1], floats[2]
            if uq >= med >= lq:
                rows.append({"jupasCode": code, "name": name, "median": med, "lq": lq, "uq": uq})
            elif med >= lq:
                rows.append({"jupasCode": code, "name": name, "median": med, "lq": lq, "uq": None})
    return rows


def parse_cuhk(section: str) -> list[dict]:
    rows = []
    for code, pre, body in chunk_by_code(section):
        name = name_from_pre_body(pre, body) or code
        vals = {}
        for label in ("UQ", "M", "LQ"):
            mm = re.search(rf"\b{label}\b([^\n]{{0,140}})", body)
            if not mm:
                continue
            cands = [float(x) for x in re.findall(r"\d+(?:\.\d+)?", mm.group(1)) if float(x) >= 10]
            if cands:
                vals[label] = cands[-1]
        if vals:
            rows.append(
                {
                    "jupasCode": code,
                    "name": name,
                    "median": vals.get("M"),
                    "lq": vals.get("LQ"),
                    "uq": vals.get("UQ"),
                }
            )
    return rows


def parse_lingnan(section: str) -> list[dict]:
    rows = []
    for m in re.finditer(
        r"Median\s+(\d+(?:\.\d+)?)[^\n]*\n\s*(JS\d{4})\s*\n\s*([^\n]+)\s*\n\s*Lower\s*\n?\s*Quartile\s*(\d+(?:\.\d+)?)",
        section,
        re.I,
    ):
        rows.append(
            {
                "jupasCode": m.group(2),
                "name": clean_name(m.group(3)),
                "median": float(m.group(1)),
                "lq": float(m.group(4)),
                "uq": None,
            }
        )
    if len(rows) < 5:
        rows = parse_generic(section, 10, 45)
    return rows


def parse_polyu(section: str) -> list[dict]:
    # PolyU scores often 150–250
    return parse_generic(section, 100, 320)


def parse_cityu(section: str) -> list[dict]:
    return parse_generic(section, 12, 55)


def parse_hkbu(section: str) -> list[dict]:
    rows = []
    for code, pre, body in chunk_by_code(section):
        name = name_from_pre_body(pre, body) or code
        med = lq = None
        m = re.search(r"Median[^\n]*\n\s*(\d{2}(?:\.\d+)?)\s*(?:\n|$)", body)
        if m:
            med = float(m.group(1))
        m = re.search(r"Lower\s*Quartile[^\n]*\n\s*(\d{2}(?:\.\d+)?)", body, re.I)
        if m:
            lq = float(m.group(1))
        if med is None:
            m = re.search(r"Median\s+(\d{2}(?:\.\d+)?)\b", body)
            if m:
                med = float(m.group(1))
        if lq is None:
            m = re.search(r"Lower\s*Quartile\s+(\d{2}(?:\.\d+)?)\b", body, re.I)
            if m:
                lq = float(m.group(1))
        if med is None and lq is None:
            med, lq = first_score_pair(body, 12, 45)
        if med is not None or lq is not None:
            rows.append({"jupasCode": code, "name": name, "median": med, "lq": lq, "uq": None})
    return rows


def parse_eduhk(section: str) -> list[dict]:
    rows = []
    for code, pre, body in chunk_by_code(section):
        name = name_from_pre_body(pre, body) or code
        # Table often LQ then Median
        med = lq = None
        pairs = re.findall(r"(?<![.\d])(\d{2}(?:\.\d+)?)\s+(\d{2}(?:\.\d+)?)(?!\d)", body)
        for a, b in pairs:
            fa, fb = float(a), float(b)
            if 12 <= fa <= 45 and 12 <= fb <= 45:
                if fa <= fb:
                    lq, med = fa, fb
                else:
                    med, lq = fa, fb
                break
        if med is not None or lq is not None:
            rows.append({"jupasCode": code, "name": name, "median": med, "lq": lq, "uq": None})
    return rows


PARSERS = {
    "HKUST": parse_hkust,
    "HKU": parse_hku,
    "CUHK": parse_cuhk,
    "Lingnan": parse_lingnan,
    "PolyU": parse_polyu,
    "CityU": parse_cityu,
    "HKBU": parse_hkbu,
    "EdUHK": parse_eduhk,
    "HKMU": lambda s: parse_generic(s, 10, 50),
}


def main() -> None:
    by_code: dict[str, dict] = {}
    stats: dict[str, dict[str, int]] = defaultdict(dict)

    for year in YEARS:
        text = (TEXT_DIR / f"af_{year}.txt").read_text()
        sections = split_sections(text)
        print(f"Year {year} sections: {list(sections)}")
        for uni, section in sections.items():
            rows = PARSERS[uni](section)
            stats[str(year)][uni] = len(rows)
            print(f"  {uni}: {len(rows)}")
            for r in rows:
                code = r["jupasCode"]
                rec = by_code.setdefault(
                    code,
                    {
                        "jupasCode": code,
                        "name": r["name"],
                        "universityShort": uni,
                        "university": UNI_FULL[uni],
                        "admissions": {},
                    },
                )
                if r["name"] and (not rec["name"] or len(r["name"]) > len(rec.get("name") or "")):
                    rec["name"] = r["name"]
                rec["universityShort"] = uni
                rec["university"] = UNI_FULL[uni]
                rec["admissions"][str(year)] = {
                    "year": year,
                    "median": r.get("median"),
                    "lq": r.get("lq"),
                    "uq": r.get("uq"),
                    "intake": None,
                    "offers": None,
                    "scaleNote": SCALE_NOTES[uni],
                }

    programmes = []
    for code, rec in sorted(by_code.items()):
        admissions = []
        for y in YEARS:
            slot = rec["admissions"].get(str(y))
            admissions.append(
                slot
                or {
                    "year": y,
                    "median": None,
                    "lq": None,
                    "uq": None,
                    "intake": None,
                    "offers": None,
                    "scaleNote": SCALE_NOTES.get(rec["universityShort"], ""),
                }
            )
        programmes.append(
            {
                "jupasCode": code,
                "name": rec["name"] or code,
                "universityShort": rec["universityShort"],
                "university": rec["university"],
                "admissions": admissions,
            }
        )

    payload = {
        "meta": {
            "source": "Extracted from JUPAS Admissions Scores PDFs (AF 2023/2024/2025)",
            "years": YEARS,
            "programmeCount": len(programmes),
            "parserStats": stats,
            "disclaimer": "School reference only. Official source remains JUPAS / institution sites. Scales differ by institution/year.",
        },
        "programmes": programmes,
    }
    OUT.write_text(json.dumps(payload, indent=2))
    print("Wrote", OUT, "programmes", len(programmes))


if __name__ == "__main__":
    main()
