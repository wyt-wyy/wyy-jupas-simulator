#!/usr/bin/env python3
"""Standalone test harness for rewritten HKUST AF parser."""
from __future__ import annotations

import re
from pathlib import Path


def clean_name(name: str) -> str:
    n = re.sub(r"\s+", " ", name or "").strip()
    n = re.sub(r"\s+\d+(?:\.\d+)?\s+\d+(?:\.\d+)?\s+\d+(?:\.\d+)?\b.*$", "", n)
    n = re.sub(r"\bLevel\s+\d\*?\*?.*", "", n, flags=re.I)
    n = re.sub(r"\b(Sci\.?\s*subjects|Physics|Biology|Chemistry|Chinese|Mathematics|ICT).*/.*", "", n, flags=re.I)
    n = re.sub(r"\b(Lower|Median|Quartile|Upper|weighting|Eng x|Best\s+\d|subjects Best).*$", "", n, flags=re.I)
    n = re.sub(r"\bJS\d{4}\b.*", "", n)
    return n.strip(" -–—|,")[:120]


def parse_hkust(section: str) -> list[dict]:
    """Parse HKUST AF weighted Highest / Median / LQ triples.

    Formats covered:
    - 2024/25 single-line: JS5102 Science (Group A) 66.94 31.13 29.66
    - 2021–23 code-then-scores: JS5102\\n63.75 28.5 27.5 ...
    - 2017–20 subject tables ending with weighted score: MEDIAN … 24 / LOWER … 22
    """
    by_code: dict[str, dict] = {}

    def put(code: str, name: str, median: float | None, lq: float | None, highest: float | None = None):
        if median is None and lq is None:
            return
        # Guard: never treat Highest Attainable alone as the median
        if highest is not None and median is not None and abs(median - highest) < 1e-6:
            return
        # Guard: grade-looking values (≤8) are subject levels, not weighted scores
        if median is not None and median <= 8:
            return
        if lq is not None and lq <= 8 and (median is None or median <= 8):
            return
        # Swap inverted median/LQ (OCR / column-order noise)
        if median is not None and lq is not None and lq > median:
            median, lq = lq, median
        prev = by_code.get(code)
        row = {
            "jupasCode": code,
            "name": clean_name(name) or code,
            "median": median,
            "lq": lq,
            "uq": None,
        }
        if prev is None:
            by_code[code] = row
            return
        # Prefer rows with both median+lq and sensible ordering
        def score(r: dict) -> int:
            s = 0
            if r["median"] is not None:
                s += 2
            if r["lq"] is not None:
                s += 2
            if r["median"] and r["lq"] and r["median"] >= r["lq"]:
                s += 1
            if r["name"] and r["name"] != code:
                s += 1
            return s

        if score(row) >= score(prev):
            by_code[code] = row

    codes = list(re.finditer(r"\b(JS\d{4})\b", section))
    for i, m in enumerate(codes):
        code = m.group(1)
        start = m.end()
        end = codes[i + 1].start() if i + 1 < len(codes) else min(len(section), start + 500)
        window = section[start:end]

        # Name: first alphabetic line-ish chunk before the score triple
        name_m = re.search(
            r"([A-Za-z][A-Za-z0-9 &/(),.'+\-]{3,90}?)(?=\s+\d{2,}(?:\.\d+)?\s+\d|\s*$|\n)",
            window.replace("\n", " "),
        )
        name = name_m.group(1).strip() if name_m else ""

        # Pattern A: scan float stream for Highest (≥40) + Median + LQ
        floats = [float(x) for x in re.findall(r"\d+(?:\.\d+)?", window)]
        picked = False
        for i in range(len(floats) - 2):
            fa, fb, fc = floats[i], floats[i + 1], floats[i + 2]
            if 40 <= fa <= 95 and 12 <= fb <= 80 and 12 <= fc <= 80 and fa + 0.01 >= fb >= fc - 0.01:
                # Skip pure grade triples and "level N" artifacts (N < 10 leading)
                if fa <= 8:
                    continue
                put(code, name, fb, fc, highest=fa)
                picked = True
                break
        if picked:
            continue

        # Pattern B (2017-style): "(Highest Attainable Weighted Score: XX)" then MEDIAN … last float, LOWER … last float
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

        # Pattern C (2020-style subject rows on same / next line): grades then trailing weighted ≥12
        if med is None:
            # First long grade-ish line's last float ≥12
            for line in window.splitlines()[:6]:
                nums = re.findall(r"(\d+(?:\.\d+)?)", line)
                grades = [float(x) for x in nums if float(x) <= 8.5]
                weighted = [float(x) for x in nums if float(x) >= 12]
                if len(grades) >= 4 and weighted:
                    med = weighted[-1]
                    break
        if lq is None:
            # Second such line often LQ
            seen_med_line = False
            for line in window.splitlines()[:8]:
                nums = re.findall(r"(\d+(?:\.\d+)?)", line)
                grades = [float(x) for x in nums if float(x) <= 8.5]
                weighted = [float(x) for x in nums if float(x) >= 12]
                if len(grades) >= 4 and weighted:
                    if not seen_med_line:
                        seen_med_line = True
                        continue
                    lq = weighted[-1]
                    break

        if med is not None or lq is not None:
            put(code, name, med, lq)

    return list(by_code.values())


if __name__ == "__main__":
    for y in range(2016, 2026):
        t = Path(f"/tmp/jupas-af/af_{y}.txt").read_text(errors="replace")
        m = re.search(r"The Hong Kong University of Science and Technology", t)
        if not m:
            print(y, "NO SECTION")
            continue
        start = m.start()
        nxt = re.search(
            r"\nThe University of Hong Kong|\nHong Kong Metropolitan|\nThe Open University",
            t[start + 80 :],
        )
        end = start + 80 + nxt.start() if nxt else start + 9000
        rows = parse_hkust(t[start:end])
        print(f"\n==== {y} ({len(rows)} programmes) ====")
        for r in sorted(rows, key=lambda x: x["jupasCode"]):
            if r["jupasCode"] in {
                "JS5102",
                "JS5103",
                "JS5200",
                "JS5282",
                "JS5300",
                "JS5411",
                "JS5181",
            }:
                print(r["jupasCode"], r["median"], r["lq"], r["name"][:40])
