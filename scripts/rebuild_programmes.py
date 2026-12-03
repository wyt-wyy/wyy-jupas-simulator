#!/usr/bin/env python3
"""Merge extracted_af.json + subject_levels.json into programmes.json (2016–2025)."""
from __future__ import annotations

import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
YEARS = list(range(2016, 2026))

UNI_LINKS = {
    "HKU": ("https://www.hku.hk/", "https://admissions.hku.hk/"),
    "CUHK": ("https://www.cuhk.edu.hk/", "https://admission.cuhk.edu.hk/"),
    "HKUST": ("https://www.hkust.edu.hk/", "https://join.hkust.edu.hk/"),
    "PolyU": ("https://www.polyu.edu.hk/", "https://www.polyu.edu.hk/study/"),
    "CityU": ("https://www.cityu.edu.hk/", "https://www.cityu.edu.hk/admo/"),
    "HKBU": ("https://www.hkbu.edu.hk/", "https://admissions.hkbu.edu.hk/"),
    "Lingnan": ("https://www.ln.edu.hk/", "https://www.ln.edu.hk/admissions/"),
    "EdUHK": ("https://www.eduhk.hk/", "https://www.apply.eduhk.hk/"),
    "HKMU": ("https://www.hkmu.edu.hk/", "https://admissions.hkmu.edu.hk/"),
}

EXTENDED85 = {"CityU", "HKU", "HKUST", "CUHK"}
MANUAL_NAMES = {
    "JS5101": "International Research Enrichment",
    "JS5102": "Science (Group A)",
    "JS5103": "Science (Group B)",
    "JS5118": "BSc in Biomedical and Health Sciences",
    "JS5181": "Science (Group A) with Extended Major in Artificial Intelligence",
    "JS5200": "Engineering",
    "JS1017": "Information Systems / Intelligent Information Systems",
    "JS1001": "BBA Global Business",
    "JS1007": "BBA Marketing",
    "JS4501": "Medicine (MBChB) Programme",
    "JS3060": "Accounting and Finance - BBA (Hons) Scheme",
    "JS7101": "Bachelor of Arts (Hons) in Chinese",
    "JS8001": "BA in Creative Music and Digital Arts",
    "JS6054": "Bachelor of Arts",
    "JS6004": "Bachelor of Arts in Architectural Studies",
}


def clean_name(name: str, code: str) -> str:
    if code in MANUAL_NAMES:
        return MANUAL_NAMES[code]
    n = re.sub(r"\s+", " ", name or "").strip()
    n = re.sub(r"\s+\d+(?:\.\d+)?\s+\d+(?:\.\d+)?\s+\d+(?:\.\d+)?\b.*$", "", n)
    n = re.sub(r"\b(Level\s+5\*?\*?).*", "", n, flags=re.I)
    n = re.sub(r"\b\d+\s*core\s*\+\s*\d+\s*elective.*$", "", n, flags=re.I)
    n = re.sub(r"\bBest\s+\d.*$", "", n, flags=re.I)
    n = re.sub(r"\b(Lower|Median|Quartile|Upper|weighting).*$", "", n, flags=re.I)
    n = re.sub(r"\bJS\d{4}\b.*", "", n).strip(" -–—|,")
    return n[:140] if len(n) >= 4 else f"Programme {code}"


def infer_discipline(name: str) -> str:
    n = name.lower()
    rules = [
        ("Medicine & Health", ["medicine", "nursing", "pharmacy", "biomed", "health", "mbchb", "mbbs"]),
        ("Engineering", ["engineering", "beng", "aviation", "robot"]),
        ("Computing & IT", ["computer", "computing", "information systems", "data science", "artificial intelligence", "ict"]),
        ("Business", ["business", "bba", "account", "finance", "marketing", "management", "economics"]),
        ("Science", ["science", "bsc", "physics", "chemistry", "biology", "mathematics", "statistics", "group a", "group b"]),
        ("Law", ["law", "llb", "legal"]),
        ("Education", ["education", "bed", "teaching"]),
        ("Social Sciences", ["social", "sociology", "psychology", "politics", "public", "geography", "global china"]),
        ("Arts & Humanities", ["arts", "chinese", "english", "history", "translation", "linguistics", "philosophy", "cultural"]),
        ("Design & Creative", ["design", "architecture", "landscape", "urban", "creative", "music", "animation"]),
    ]
    for disc, keys in rules:
        if any(k in n for k in keys):
            return disc
    return "General"


def default_requirements(disc: str, uni: str):
    core = [
        {"subject": "Chinese Language", "minGrade": "3"},
        {"subject": "English Language", "minGrade": "3"},
        {"subject": "Mathematics", "minGrade": "2"},
    ]
    specific = []
    if disc in ("Engineering", "Computing & IT", "Science"):
        core[2] = {"subject": "Mathematics", "minGrade": "3"}
        specific.append(
            {
                "subject": "Physics",
                "minGrade": "3",
                "alternatives": [
                    "Chemistry",
                    "Biology",
                    "Mathematics Extended Module 2 (M2)",
                    "Mathematics Extended Module 1 (M1)",
                    "ICT",
                ],
                "label": "Science / M1 / M2 / ICT elective",
            }
        )
    if disc == "Medicine & Health":
        specific.extend(
            [
                {"subject": "Biology", "minGrade": "3"},
                {"subject": "Chemistry", "minGrade": "3"},
            ]
        )
        core[1] = {"subject": "English Language", "minGrade": "4"}
    if disc == "Law":
        core[1] = {"subject": "English Language", "minGrade": "5"}
        core[0] = {"subject": "Chinese Language", "minGrade": "4"}
    if disc == "Business" and uni in ("HKU", "HKUST", "CUHK"):
        core[1] = {"subject": "English Language", "minGrade": "4"}
        core[2] = {"subject": "Mathematics", "minGrade": "3"}
    return {
        "csdRequired": True,
        "core": core,
        "specific": specific,
        "electivesMin": 2,
        "notes": "Minimum floors are indicative — confirm on the official programme page for the current cycle.",
    }


def default_weighting(disc: str, uni: str, scale: str):
    multipliers = {}
    preferred = ["Chinese Language", "English Language", "Mathematics"]
    if disc in ("Engineering", "Computing & IT", "Science"):
        multipliers = {
            "Mathematics": 2,
            "Mathematics Extended Module 2 (M2)": 1.5,
            "Physics": 1.5,
            "Chemistry": 1.5,
            "ICT": 1.5,
        }
        preferred = ["Mathematics", "Mathematics Extended Module 2 (M2)", "Physics"]
    elif disc == "Business":
        multipliers = {"English Language": 1.5, "Mathematics": 1.5, "Economics": 1.5, "BAFS": 1.5}
        preferred = ["English Language", "Mathematics", "Economics"]
    elif disc == "Medicine & Health":
        multipliers = {"Biology": 1.5, "Chemistry": 1.5, "English Language": 1.2}
        preferred = ["Biology", "Chemistry", "English Language"]
    elif disc in ("Arts & Humanities", "Education"):
        multipliers = {"Chinese Language": 1.5, "English Language": 1.5}
    elif disc == "Law":
        multipliers = {"English Language": 2, "Chinese Language": 1.5}
        preferred = ["English Language", "Chinese Language"]
    scale_note = (
        "Extended conversion used in many recent AF tables: 5**=8.5, 5*=7, 5=5.5, 4=4…"
        if scale == "extended85"
        else "Standard DSE counselling scale: 5**=7, 5*=6, 5=5, 4=4, 3=3, 2=2, 1=1"
    )
    if uni == "PolyU":
        scale_note = "PolyU publishes institution-weighted scores — compare within PolyU only."
        scale = "polyu_reference"
    return {
        "mode": "best5",
        "scaleNote": scale_note,
        "scoreScale": scale,
        "multipliers": multipliers,
        "preferredSubjects": preferred,
        "bonusNote": "Weightings are simplified counselling defaults — replace with official programme weightings when available.",
    }


def main() -> None:
    extracted = json.loads((ROOT / "src/data/extracted_af.json").read_text())
    subject = json.loads((ROOT / "src/data/subject_levels.json").read_text())["byCode"]

    programmes = []
    for rec in extracted["programmes"]:
        code = rec["jupasCode"]
        name = clean_name(rec.get("name", code), code)
        uni = rec["universityShort"]
        disc = infer_discipline(name)
        if code in ("JS5101", "JS5102", "JS5103", "JS5118", "JS5181"):
            disc = "Science"
        if code.startswith("JS52") and "Engineering" in name:
            disc = "Engineering"
        if code == "JS1017":
            disc = "Computing & IT"
        scale = "extended85" if uni in EXTENDED85 else "standard7"
        levels_by_year = subject.get(code, {})

        admissions = []
        # map existing extracted admissions by year
        by_year = {a["year"]: a for a in rec.get("admissions", [])}
        for y in YEARS:
            slot = by_year.get(y) or {
                "year": y,
                "median": None,
                "lq": None,
                "uq": None,
                "intake": None,
                "offers": None,
                "scaleNote": "",
            }
            # ensure keys
            for k in ("median", "lq", "uq", "intake", "offers"):
                slot.setdefault(k, None)
            src = levels_by_year.get(str(y))
            if src:
                slot["subjectLevels"] = src.get("subjectLevels") or []
                if slot.get("median") is None and src.get("median") is not None:
                    slot["median"] = src["median"]
                if slot.get("lq") is None and src.get("lq") is not None:
                    slot["lq"] = src["lq"]
                if slot.get("uq") is None and src.get("uq") is not None:
                    slot["uq"] = src["uq"]
            else:
                slot["subjectLevels"] = []
            admissions.append(slot)

        prog_url, adm_url = UNI_LINKS.get(uni, ("https://www.jupas.edu.hk/", "https://www.jupas.edu.hk/"))
        programmes.append(
            {
                "id": code.lower(),
                "jupasCode": code,
                "name": name,
                "university": rec["university"],
                "universityShort": uni,
                "faculty": disc,
                "discipline": disc,
                "intro": (
                    f"{name} at {rec['university']}. Admissions Median/LQ/UQ and per-subject DSE "
                    f"levels (where published) are from JUPAS AF PDFs 2016–2025 for local Main Round offers."
                ),
                "highlights": ["AF 2016–2025 integrated", "Confirm official weighting each cycle"],
                "requirements": default_requirements(disc, uni),
                "weighting": default_weighting(disc, uni, scale),
                "admissions": admissions,
                "links": {
                    "programme": prog_url,
                    "universityAdmissions": adm_url,
                    "jupas": "https://www.jupas.edu.hk/",
                },
                "dataNote": (
                    "Stats from JUPAS AF PDFs 2016–2025. subjectLevels hold per-subject median/LQ/UQ "
                    "DSE grades when the PDF publishes them. Requirements/weightings are counselling defaults."
                ),
            }
        )

    out = {
        "meta": {
            "title": "WYY JUPAS Dataset (AF 2016–2025 + subject levels)",
            "version": "3.0.0",
            "updated": "2026-05-03",
            "years": YEARS,
            "disclaimer": (
                "Admissions Median/LQ/UQ and per-subject DSE levels extracted from JUPAS AF PDFs "
                "(2016–2025) for TWGHs Mrs. Wu York Yu Memorial College counselling. Official "
                "JUPAS/institution websites prevail. Scales differ by institution/year. Missing "
                "metrics/subjects show as N/A. Interviews, banding and competition affect offers."
            ),
            "sources": [f"uploads/af_{y}_JUPAS.pdf" for y in YEARS],
            "programmeCount": len(programmes),
            "subjectLevelCodes": sum(
                1 for p in programmes if any(a.get("subjectLevels") for a in p["admissions"])
            ),
        },
        "programmes": programmes,
    }
    path = ROOT / "src/data/programmes.json"
    path.write_text(json.dumps(out, indent=2, ensure_ascii=False))
    print("Wrote", path, "programmes", len(programmes))
    print("with subject levels", out["meta"]["subjectLevelCodes"])
    p = next(x for x in programmes if x["jupasCode"] == "JS1017")
    for a in p["admissions"]:
        if a["median"] is not None or a["subjectLevels"]:
            print(
                "JS1017",
                a["year"],
                "med",
                a["median"],
                "lq",
                a["lq"],
                "subjects",
                len(a["subjectLevels"]),
            )


if __name__ == "__main__":
    main()
