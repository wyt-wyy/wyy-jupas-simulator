#!/usr/bin/env python3
"""Extract per-subject AF admission grade levels (Median/LQ/UQ) from PDF text dumps."""
from __future__ import annotations

import json
import re
from collections import defaultdict
from pathlib import Path

TEXT_DIR = Path("/tmp/jupas-af")
OUT = Path("/agent/repos/wyy-jupas-simulator/src/data/subject_levels.json")
YEARS = list(range(2016, 2026))

GRADE_TOK = r"(?:5\*\*|5\*|Attained|A|Unattained|\d+(?:\.\d+)?|[1-5])"
GRADE_RE = re.compile(rf"^{GRADE_TOK}$", re.I)


def split_sections(text: str) -> dict[str, str]:
    markers = [
        ("CityU", "City University of Hong Kong"),
        ("HKBU", "Hong Kong Baptist University"),
        ("Lingnan", "Lingnan University"),
        ("CUHK", "The Chinese University of Hong Kong"),
        ("EdUHK", "The Education University of Hong Kong"),
        ("PolyU", "The Hong Kong Polytechnic University"),
        ("HKUST", "The Hong Kong University of Science and Technology"),
        ("HKU", "The University of Hong Kong"),
        ("HKMU", "Hong Kong Metropolitan University"),
        ("HKMU", "The Open University of Hong Kong"),
        ("HKMU", "Open University of Hong Kong"),
    ]
    # also catch OCR-split Lingnan headers
    alt = [("Lingnan", "Lin gnan University"), ("Lingnan", "Ling nan University")]
    hits = []
    for short, m in markers + alt:
        i = text.find(m)
        if i >= 0:
            hits.append((i, short))
    # unique by first occurrence per short
    seen = set()
    ordered = []
    for i, short in sorted(hits):
        if short in seen:
            continue
        seen.add(short)
        ordered.append((i, short))
    sections = {}
    for n, (start, short) in enumerate(ordered):
        end = ordered[n + 1][0] if n + 1 < len(ordered) else len(text)
        sections[short] = text[start:end]
    return sections


def tokenize_grades(parts: list[str]) -> list[str]:
    out = []
    for p in parts:
        p = p.strip()
        if not p:
            continue
        # normalize Attained
        if p.lower() == "attained":
            out.append("Attained")
        elif p == "A":  # CUHK CSD Attained marker in many tables
            out.append("Attained")
        else:
            out.append(p)
    return out


def zip_levels(subjects: list[str], grades: list[str]) -> list[dict]:
    rows = []
    for i, subj in enumerate(subjects):
        g = grades[i] if i < len(grades) else None
        rows.append({"subject": subj, "grade": g})
    return rows


def parse_cityu_2023(section: str) -> dict[str, dict]:
    """CityU 2023 publishes Median/LQ rows with per-subject DSE levels after weighted score."""
    result = {}
    chunks = re.split(r"(JS\d{4})", section)
    i = 1
    while i < len(chunks) - 1:
        code = chunks[i]
        body = chunks[i + 1]
        # Detect subject header order from weight line context
        # Common: Eng Chi Math LS Elective1 Elective2 [Elective3]
        header = body[:500]
        subjects = []
        # Heuristic subject column order for CityU 2023
        if "Elective 3" in header or "Elective3" in header.replace(" ", ""):
            subjects = [
                "English Language",
                "Chinese Language",
                "Mathematics",
                "Liberal Studies",
                "Elective 1",
                "Elective 2",
                "Elective 3",
            ]
        else:
            subjects = [
                "English Language",
                "Chinese Language",
                "Mathematics",
                "Liberal Studies",
                "Elective 1",
                "Elective 2",
            ]

        med_grades = lq_grades = None
        med_score = lq_score = None

        m = re.search(
            r"Median\d?\s+(\d+(?:\.\d+)?)\s+((?:(?:5\*\*|5\*|[1-5])\s+)+)(?:5\*\*|5\*|[1-5])?",
            body,
        )
        # simpler: Median 24 3 5 4 4 4 4
        m = re.search(r"Median\d?\s+(\d+(?:\.\d+)?)\s+(.+)", body)
        if m:
            med_score = float(m.group(1))
            toks = re.findall(r"5\*\*|5\*|[1-5]", m.group(2))
            if len(toks) >= 4:
                med_grades = toks[: len(subjects)]

        m = re.search(
            r"Lower\s*\n?\s*(?:Quartile\s*)?(\d+(?:\.\d+)?)\s+((?:(?:5\*\*|5\*|[1-5])\s*)+)",
            body,
            re.I,
        )
        if not m:
            m = re.search(
                r"Lower\s*\n\s*(\d+(?:\.\d+)?)\s+((?:\d\s+)+)\d?",
                body,
                re.I,
            )
        if m:
            lq_score = float(m.group(1))
            toks = re.findall(r"5\*\*|5\*|[1-5]", m.group(2) if m.lastindex >= 2 else "")
            # alternate pattern "Lower\n23 3 5 4 4 4 3\nQuartile"
            if not toks:
                m2 = re.search(
                    r"Lower\s*\n\s*(\d+(?:\.\d+)?)\s+((?:(?:5\*\*|5\*|[1-5])\s+)+)(?:5\*\*|5\*|[1-5])?",
                    body,
                    re.I,
                )
                if m2:
                    lq_score = float(m2.group(1))
                    toks = re.findall(r"5\*\*|5\*|[1-5]", m2.group(0))
                    toks = toks[1:]  # drop score
            if len(toks) >= 4:
                lq_grades = toks[: len(subjects)]

        # Fallback Lower line without "Median" word spacing issues
        if lq_grades is None:
            m2 = re.search(
                r"\n\s*(\d{2}(?:\.\d+)?)\s+((?:(?:5\*\*|5\*|[1-5])\s+){3,}(?:5\*\*|5\*|[1-5]))\s*\n\s*Quartile",
                body,
                re.I,
            )
            if m2:
                lq_score = float(m2.group(1))
                toks = re.findall(r"5\*\*|5\*|[1-5]", m2.group(2))
                lq_grades = toks[: len(subjects)]

        if med_grades or lq_grades:
            levels = []
            for idx, subj in enumerate(subjects):
                levels.append(
                    {
                        "subject": subj,
                        "median": med_grades[idx] if med_grades and idx < len(med_grades) else None,
                        "lq": lq_grades[idx] if lq_grades and idx < len(lq_grades) else None,
                        "uq": None,
                    }
                )
            result[code] = {
                "subjectLevels": levels,
                "median": med_score,
                "lq": lq_score,
            }
        i += 2
    return result


def parse_hkbu(section: str) -> dict[str, dict]:
    """HKBU Median / Lower Quartile rows with CHIN ENGL MATH LSTD|CSD + electives."""
    result = {}
    chunks = re.split(r"(JS\d{4})", section)
    i = 1
    while i < len(chunks) - 1:
        code = chunks[i]
        body = chunks[i + 1]
        # subjects
        if re.search(r"\bCSD\b", body[:400]):
            subjects = [
                "Chinese Language",
                "English Language",
                "Mathematics",
                "Citizenship and Social Development",
                "Elective 1",
                "Elective 2",
                "Elective 3",
                "Elective 4",
            ]
        else:
            subjects = [
                "Chinese Language",
                "English Language",
                "Mathematics",
                "Liberal Studies",
                "Elective 1",
                "Elective 2",
                "Elective 3",
                "Elective 4",
            ]

        def parse_row(label: str) -> tuple[float | None, list[str] | None]:
            # Median 5* 4 4 Attained 4 3\n21.04  OR Median 5* 4 4 4 3 3\n24.75
            m = re.search(
                rf"{label}\s+((?:(?:5\*\*|5\*|Attained|[1-5])\s+)+)(?:5\*\*|5\*|Attained|[1-5])?",
                body,
                re.I,
            )
            if not m:
                return None, None
            line = m.group(0)
            toks = re.findall(r"5\*\*|5\*|Attained|[1-5]", line, flags=re.I)
            # drop the label word if captured — label isn't a grade
            grades = [t if t.lower() != "attained" else "Attained" for t in toks]
            # score often on next line
            rest = body[m.end() : m.end() + 40]
            sm = re.search(r"^\s*(\d{2}(?:\.\d+)?)\b", rest, re.M)
            score = float(sm.group(1)) if sm else None
            # sometimes score precedes grades on same conceptual block — try previous line number near Mean
            return score, grades

        med_score, med_grades = parse_row("Median")
        lq_score, lq_grades = parse_row(r"Lower\s*Quartile")

        # If median score still None, look for lone score line after Median block
        if med_grades and med_score is None:
            m = re.search(
                r"Median[^\n]*\n\s*(\d{2}(?:\.\d+)?)\s*(?:\n|$)",
                body,
                re.I,
            )
            if m:
                med_score = float(m.group(1))

        if med_grades or lq_grades:
            n = max(len(med_grades or []), len(lq_grades or []), 4)
            use_subjects = subjects[:n]
            levels = []
            for idx, subj in enumerate(use_subjects):
                levels.append(
                    {
                        "subject": subj,
                        "median": med_grades[idx] if med_grades and idx < len(med_grades) else None,
                        "lq": lq_grades[idx] if lq_grades and idx < len(lq_grades) else None,
                        "uq": None,
                    }
                )
            # trim trailing empty electives
            while levels and levels[-1]["median"] is None and levels[-1]["lq"] is None:
                levels.pop()
            result[code] = {
                "subjectLevels": levels,
                "median": med_score,
                "lq": lq_score,
            }
        i += 2
    return result


def parse_lingnan(section: str) -> dict[str, dict]:
    """Lingnan: Median <score> Chi Eng Math El1 El2 ; Lower Quartile same."""
    result = {}
    subjects = [
        "Chinese Language",
        "English Language",
        "Mathematics",
        "Elective 1",
        "Elective 2",
    ]
    # Pattern pairs around each JS code
    for m in re.finditer(r"(JS\d{4})", section):
        code = m.group(1)
        # look backwards and forwards for Median/Lower
        window = section[max(0, m.start() - 120) : m.end() + 280]
        med = re.search(
            r"Median\s+(\d+(?:\.\d+)?)\s+((?:\d+(?:\.\d+)?\s+){4}\d+(?:\.\d+)?)",
            window,
        )
        lq = re.search(
            r"Lower(?:\s*\n?\s*Quartile)?\s+(\d+(?:\.\d+)?)\s+((?:\d+(?:\.\d+)?\s+){4}\d+(?:\.\d+)?)",
            window,
            re.I,
        )
        # Also "Lower\n25.27 4 3 3 4 3\nQuartile" after name
        if not lq:
            lq = re.search(
                r"Lower\s*\n?\s*(?:[^\n]*\n)?\s*(\d+(?:\.\d+)?)\s+((?:\d+(?:\.\d+)?\s+){4}\d+(?:\.\d+)?)",
                window,
                re.I,
            )
        med_grades = re.findall(r"\d+(?:\.\d+)?", med.group(2)) if med else None
        lq_grades = re.findall(r"\d+(?:\.\d+)?", lq.group(2)) if lq else None
        # strip to 5 subject grades (already)
        if med_grades:
            med_grades = med_grades[:5]
        if lq_grades:
            lq_grades = lq_grades[:5]
        if med_grades or lq_grades:
            levels = []
            for idx, subj in enumerate(subjects):
                levels.append(
                    {
                        "subject": subj,
                        "median": med_grades[idx] if med_grades and idx < len(med_grades) else None,
                        "lq": lq_grades[idx] if lq_grades and idx < len(lq_grades) else None,
                        "uq": None,
                    }
                )
            result[code] = {
                "subjectLevels": levels,
                "median": float(med.group(1)) if med else None,
                "lq": float(lq.group(1)) if lq else None,
            }
    return result


def parse_cuhk(section: str) -> dict[str, dict]:
    """CUHK UQ/M/LQ lines with CHI ENG MATH CSD/LS + electives + weighted total."""
    result = {}
    chunks = re.split(r"(JS\d{4})", section)
    i = 1
    while i < len(chunks) - 1:
        code = chunks[i]
        body = chunks[i + 1][:700]
        # Subject columns typical: CHI ENG MATH CSD/LS electives...
        # Detect CSD (A) vs LS era
        has_csd = bool(re.search(r"\bA\b", body[:300])) and "CSD" in section[:800]

        def parse_label(label: str) -> tuple[list[str] | None, float | None]:
            mm = re.search(rf"\b{label}\b([^\n]{{5,160}})", body)
            if not mm:
                return None, None
            raw = mm.group(1).strip()
            # Cut off selection-principle notes ("Best 5", weight bullets, etc.)
            raw = re.split(r"\bBest\b|\u2022|•", raw, maxsplit=1)[0]
            # Prefer 5**/5* before bare digits; allow Attained / A (CSD)
            toks = re.findall(r"5\*\*|5\*|Attained|\d+(?:\.\d+)?|A", raw, flags=re.I)
            grades: list[str] = []
            total = None
            for t in toks:
                if re.fullmatch(r"\d+(?:\.\d+)?", t) and float(t) >= 10:
                    total = float(t)
                    break  # weighted total ends the grade list
                if t.upper() == "A" or t.lower() == "attained":
                    grades.append("Attained")
                elif t in {"1", "2", "3", "4", "5", "5*", "5**"}:
                    grades.append(t)
                elif re.fullmatch(r"\d+(?:\.\d+)?", t) and float(t) < 10:
                    grades.append(t)
            return grades or None, total

        uq_g, uq_t = parse_label("UQ")
        m_g, m_t = parse_label("M")
        lq_g, lq_t = parse_label("LQ")

        if not (uq_g or m_g or lq_g):
            i += 2
            continue

        # Determine subject labels from max grade count
        n = max(len(uq_g or []), len(m_g or []), len(lq_g or []))
        # Typical CUHK: CHI ENG MATH CSD E1 E2 [E3 E4]
        base = ["Chinese Language", "English Language", "Mathematics"]
        if has_csd or (m_g and "Attained" in m_g) or (uq_g and "Attained" in (uq_g or [])) or (
            lq_g and "Attained" in (lq_g or [])
        ):
            base.append("Citizenship and Social Development")
        else:
            # older LS column may appear as a grade number rather than Attained
            base.append("Liberal Studies / CSD")
        while len(base) < n:
            base.append(f"Elective {len(base) - 3}")

        levels = []
        for idx in range(n):
            levels.append(
                {
                    "subject": base[idx],
                    "median": m_g[idx] if m_g and idx < len(m_g) else None,
                    "lq": lq_g[idx] if lq_g and idx < len(lq_g) else None,
                    "uq": uq_g[idx] if uq_g and idx < len(uq_g) else None,
                }
            )
        result[code] = {
            "subjectLevels": levels,
            "median": m_t,
            "lq": lq_t,
            "uq": uq_t,
        }
        i += 2
    return result


def main() -> None:
    # code -> year -> payload
    store: dict[str, dict[str, dict]] = defaultdict(dict)
    stats = defaultdict(dict)

    for year in YEARS:
        text = (TEXT_DIR / f"af_{year}.txt").read_text()
        sections = split_sections(text)
        parsers = {
            "HKBU": parse_hkbu,
            "Lingnan": parse_lingnan,
            "CUHK": parse_cuhk,
        }
        # CityU AF often publishes Median/LQ subject levels through ~2023
        if "CityU" in sections and year <= 2023:
            parsers["CityU"] = parse_cityu_2023

        for uni, parser in parsers.items():
            if uni not in sections:
                stats[str(year)][uni] = 0
                continue
            rows = parser(sections[uni])
            stats[str(year)][uni] = len(rows)
            for code, payload in rows.items():
                store[code][str(year)] = {**payload, "universityHint": uni}

    OUT.write_text(
        json.dumps(
            {
                "meta": {
                    "source": "Per-subject AF grade levels from JUPAS AF PDF text dumps",
                    "years": YEARS,
                    "parsers": "CityU@2023, HKBU, Lingnan, CUHK",
                    "stats": {k: dict(v) for k, v in stats.items()},
                    "note": "Not all institutions publish subject-level grades every year; missing years stay absent.",
                },
                "byCode": store,
            },
            indent=2,
        )
    )
    print("Wrote", OUT)
    print("Codes with any subject levels:", len(store))
    print("Stats:", json.dumps({k: dict(v) for k, v in stats.items()}, indent=2))
    # JS1017 check
    print("JS1017:", json.dumps(store.get("JS1017", {}), indent=2)[:800])


if __name__ == "__main__":
    main()
