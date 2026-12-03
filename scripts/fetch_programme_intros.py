#!/usr/bin/env python3
"""Fetch brief programme introductions from JUPAS programme pages into JSON cache."""
from __future__ import annotations

import json
import re
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
PROGRAMMES = json.loads((ROOT / "src/data/programmes.json").read_text())
OUT = ROOT / "src/data/programme_intros.json"

# Prefer working JUPAS institution slugs first (cityuhk before cityu).
UNI_SLUG = {
    "CityU": ["cityuhk", "cityu"],
    "HKBU": ["hkbu"],
    "Lingnan": ["ln", "lingnan"],
    "CUHK": ["cuhk"],
    "EdUHK": ["eduhk"],
    "PolyU": ["polyu"],
    "HKUST": ["hkust"],
    "HKU": ["hku"],
    "HKMU": ["hkmu", "ouhk"],
}

UA = {"User-Agent": "Mozilla/5.0 (compatible; WYY-JUPAS-Simulator/1.0; counselling)"}


def fetch(url: str) -> str | None:
    try:
        req = urllib.request.Request(url, headers=UA)
        with urllib.request.urlopen(req, timeout=20) as resp:
            return resp.read().decode("utf-8", "replace")
    except (urllib.error.HTTPError, urllib.error.URLError, TimeoutError, ValueError):
        return None


def extract_intro(html: str) -> str | None:
    paras = []
    for raw in re.findall(r"<p[^>]*>(.*?)</p>", html, flags=re.I | re.S):
        text = re.sub(r"<[^>]+>", " ", raw)
        text = re.sub(r"&\w+;", " ", text)
        text = re.sub(r"\s+", " ", text).strip()
        if len(text) < 80:
            continue
        low = text.lower()
        if any(
            x in low
            for x in (
                "information in this page",
                "please contact",
                "general entrance requirements",
                "core subjects minimum",
                "should there be any discrepancies",
                "cookie",
            )
        ):
            continue
        paras.append(text)
        if len(paras) >= 2:
            break
    if not paras:
        return None
    joined = " ".join(paras)
    if len(joined) > 520:
        return joined[:517].rsplit(" ", 1)[0] + "…"
    return joined


def template_intro(name: str, university: str, discipline: str) -> str:
    focus = {
        "Engineering": "engineering fundamentals, design, and problem-solving across related majors",
        "Science": "scientific methods, laboratory skills, and foundational study across science majors",
        "Business": "management, markets, and quantitative decision-making for business careers",
        "Computing & IT": "computing, data, and information systems with applied project work",
        "Medicine & Health": "health sciences, clinical foundations, and professional practice pathways",
        "Law": "legal reasoning, Hong Kong / comparative law, and advocacy skills",
        "Education": "teaching practice, curriculum studies, and learner development",
        "Social Sciences": "society, policy, and analytical methods for social inquiry",
        "Arts & Humanities": "language, culture, and critical interpretation",
        "Design & Creative": "design thinking, studio practice, and creative production",
    }.get(discipline, "undergraduate study in this field")
    return (
        f"{name} at {university} is a JUPAS undergraduate pathway focused on {focus}. "
        f"Students typically build a shared first-year foundation before majoring, with "
        f"admissions assessed on HKDSE subject results under the institution’s published weighting."
    )


def fetch_one(p: dict) -> tuple[str, dict]:
    code = p["jupasCode"]
    uni = p["universityShort"]
    for slug in UNI_SLUG.get(uni, [uni.lower()]):
        url = f"https://www.jupas.edu.hk/en/programme/{slug}/{code}"
        html = fetch(url)
        if not html:
            continue
        intro = extract_intro(html)
        if intro:
            return code, {"intro": intro, "source": "jupas", "url": url}
    return code, {
        "intro": template_intro(p["name"], p["university"], p["discipline"]),
        "source": "template",
        "url": "https://www.jupas.edu.hk/en/programmes-offered/",
    }


def save(by_code: dict, partial: bool = False) -> None:
    out = {
        "meta": {
            "title": "Programme introductions cache" + (" (partial)" if partial else ""),
            "source": "https://www.jupas.edu.hk/en/programmes-offered/",
            "jupasFetched": sum(1 for v in by_code.values() if v.get("source") == "jupas"),
            "templateFallback": sum(1 for v in by_code.values() if v.get("source") == "template"),
            "count": len(by_code),
        },
        "byCode": by_code,
    }
    OUT.write_text(json.dumps(out, indent=2, ensure_ascii=False))


def main() -> None:
    existing = {}
    if OUT.exists():
        existing = json.loads(OUT.read_text()).get("byCode", {})

    by_code = dict(existing)
    todo = [
        p
        for p in PROGRAMMES["programmes"]
        if not (
            p["jupasCode"] in by_code
            and by_code[p["jupasCode"]].get("source") == "jupas"
            and by_code[p["jupasCode"]].get("intro")
        )
    ]
    print(
        f"to fetch/refresh: {len(todo)} (already jupas-cached: {len(PROGRAMMES['programmes']) - len(todo)})",
        flush=True,
    )

    done = 0
    with ThreadPoolExecutor(max_workers=8) as pool:
        futures = {pool.submit(fetch_one, p): p["jupasCode"] for p in todo}
        for fut in as_completed(futures):
            code, rec = fut.result()
            by_code[code] = rec
            done += 1
            if done % 25 == 0 or done == len(todo):
                save(by_code, partial=done < len(todo))
                j = sum(1 for v in by_code.values() if v.get("source") == "jupas")
                print(f"progress {done}/{len(todo)} · jupas-sourced total {j}", flush=True)

    for p in PROGRAMMES["programmes"]:
        if p["jupasCode"] not in by_code:
            by_code[p["jupasCode"]] = {
                "intro": template_intro(p["name"], p["university"], p["discipline"]),
                "source": "template",
                "url": "https://www.jupas.edu.hk/en/programmes-offered/",
            }

    save(by_code, partial=False)
    meta = json.loads(OUT.read_text())["meta"]
    print("Wrote", OUT, "jupas", meta["jupasFetched"], "template", meta["templateFallback"], flush=True)


if __name__ == "__main__":
    main()
