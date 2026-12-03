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
    "JS5300": "Business and Management",
    "JS5411": "BSc in Global China Studies",
    "JS5412": "BSc in Quantitative Social Analysis",
    "JS1017": "Information Systems / Intelligent Information Systems",
    "JS1001": "BBA Global Business",
    "JS1007": "BBA Marketing",
    "JS4501": "Medicine (MBChB) Programme",
    "JS4601": "Science (broad-based)",
    "JS4648": "Earth and Environmental Sciences",
    "JS4682": "Enrichment Mathematics",
    "JS4690": "Enrichment Stream in Theoretical Physics",
    "JS4719": "Risk Management Science",
    "JS4401": "Engineering (broad-based)",
    "JS4725": "Biotechnology, Entrepreneurship and Healthcare Management",
    "JS4537": "Public Health",
    "JS4858": "Global Communication",
    "JS4020": "Cultural Studies",
    "JS4022": "Cultural Management",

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


SCI = [
    "Physics",
    "Chemistry",
    "Biology",
    "Mathematics Extended Module 1 (M1)",
    "Mathematics Extended Module 2 (M2)",
]
SCI_ICT = SCI + ["ICT", "Design and Applied Technology"]


def scale_highlight(score_scale: str) -> str:
    return {
        "extended85": "AF scale: 5**=8.5 … 2=2",
        "standard7": "AF scale: 5**=7 … 1=1",
        "polyu_reference": "PolyU institution-weighted AF scale",
    }.get(score_scale, f"AF scale: {score_scale}")


def hkust_weighting(code: str, disc: str) -> dict:
    """AF-aligned HKUST formulae (5**=8.5). Documented per programme in JSON."""
    base = {
        "scoreScale": "extended85",
        "scaleNote": "HKUST: 5**=8.5, 5*=7, 5=5.5, 4=4, 3=3, 2=2. Best 5 + 6th-subject bonus where noted.",
        "defaultMultiplier": 1,
        "preferredSubjects": [],
    }
    if code.startswith("JS52") or code in ("JS5711", "JS5901", "JS5812", "JS5813") or (
        disc == "Engineering" and not code.startswith("JS53")
    ):
        return {
            **base,
            "mode": "best5_plus_6th",
            "multipliers": {"English Language": 2, "Mathematics": 2},
            "categoryRules": [{"id": "sci_ict", "subjects": SCI_ICT, "multiplier": 2, "pick": 1}],
            "sixthBonusWeight": 0.5,
            "formulaNote": "HKUST Engineering-style: Eng×2 + Math×2 + best Sci/ICT/M1/M2×2 + best 2 others×1 + 0.5×6th (AF).",
            "bonusNote": "Matches AF Eng×2 + Math×2 + Best Sci/ICT with weighting + Best 2; 6th-subject bonus included.",
        }
    if code.startswith("JS53") or code in ("JS5811", "JS5814", "JS5822") or disc == "Business":
        return {
            **base,
            "mode": "best6",
            "multipliers": {"English Language": 2, "Mathematics": 2},
            "categoryRules": [],
            "sixthBonusWeight": 0,
            "formulaNote": "HKUST Business-style: Eng×2 + Math×2 + best 4 other subjects (6 subjects; AF).",
            "bonusNote": "AF formula Eng×2 + Math×2 + Best 4 subjects on 8.5-point scale.",
        }
    if code == "JS5412":
        return {
            **base,
            "mode": "best6",
            "multipliers": {"English Language": 2, "Mathematics": 2},
            "categoryRules": [
                {
                    "id": "m1m2",
                    "subjects": [
                        "Mathematics Extended Module 1 (M1)",
                        "Mathematics Extended Module 2 (M2)",
                    ],
                    "multiplier": 2,
                    "pick": 1,
                }
            ],
            "formulaNote": "HKUST QSA-style: Eng×2 + Math×2 (+ M1/M2 preference) + best other subjects (6 subjects).",
        }
    if code == "JS5411" or disc in ("Social Sciences", "Arts & Humanities"):
        return {
            **base,
            "mode": "best6",
            "multipliers": {"English Language": 2, "Chinese Language": 1.5},
            "categoryRules": [],
            "formulaNote": "HKUST HSS-style: Eng×2 + Chi×1.5 + best 4 other subjects (6 subjects; AF).",
            "bonusNote": "AF formula Eng×2 + Chi×1.5 + Best 4 subjects.",
        }
    # School of Science default (JS5102 / 5103 / 5181 / 5101 / 5118)
    return {
        **base,
        "mode": "best5_plus_6th",
        "multipliers": {"English Language": 1.5, "Mathematics": 2},
        "categoryRules": [{"id": "science", "subjects": SCI, "multiplier": 2, "pick": 1}],
        "sixthBonusWeight": 0.5,
            "formulaNote": "HKUST Science-style: Eng×1.5 + Math×2 + best Sci/M1/M2×2 + best 2 others×1 + 0.5×6th (AF).",
        "bonusNote": "Aligned with AF Science formulae and highest-attainable weight totals (~7.5 on the 8.5-point scale).",
    }


def default_weighting(disc: str, uni: str, scale: str, code: str = ""):
    if uni == "HKUST":
        return hkust_weighting(code, disc)

    multipliers = {}
    preferred = ["Chinese Language", "English Language", "Mathematics"]
    formula = "Best 5 subjects (counselling default)."
    mode = "best5"
    if disc in ("Engineering", "Computing & IT", "Science"):
        multipliers = {
            "English Language": 1.5 if uni == "CityU" else 1,
            "Mathematics": 2 if uni in ("CityU", "HKU") else 1.5,
            "Mathematics Extended Module 2 (M2)": 1.5,
            "Physics": 1.5,
            "Chemistry": 1.5,
            "ICT": 1.5,
        }
        preferred = ["Mathematics", "Mathematics Extended Module 2 (M2)", "Physics"]
        formula = f"{uni}: Maths/science-weighted Best 5 (counselling approximation of AF selection)."
    elif disc == "Business":
        multipliers = {"English Language": 1.5, "Mathematics": 1.5, "Economics": 1.5, "BAFS": 1.5}
        preferred = ["English Language", "Mathematics", "Economics"]
        formula = f"{uni}: Business-weighted Best 5 (Eng/Math/Econ emphasis)."
    elif disc == "Medicine & Health":
        multipliers = {"Biology": 1.5, "Chemistry": 1.5, "English Language": 1.2}
        preferred = ["Biology", "Chemistry", "English Language"]
        formula = f"{uni}: Science/health-weighted Best 5."
    elif disc in ("Arts & Humanities", "Education"):
        multipliers = {"Chinese Language": 1.5, "English Language": 1.5}
        formula = f"{uni}: Language-weighted Best 5."
    elif disc == "Law":
        multipliers = {"English Language": 2, "Chinese Language": 1.5}
        preferred = ["English Language", "Chinese Language"]
        formula = f"{uni}: Law-weighted Best 5 (English emphasis)."
    else:
        formula = f"{uni}: Equal-weight Best 5 counselling default."

    scale_note = (
        "Extended conversion used in many recent AF tables: 5**=8.5, 5*=7, 5=5.5, 4=4…"
        if scale == "extended85"
        else "Standard DSE counselling scale: 5**=7, 5*=6, 5=5, 4=4, 3=3, 2=2, 1=1"
    )
    if uni == "PolyU":
        scale_note = "PolyU publishes institution-weighted scores — compare within PolyU only."
        scale = "polyu_reference"
        formula = "PolyU institution-weighted AF scale (not raw Best 5)."
    if uni == "HKU" and disc in ("Arts & Humanities", "Social Sciences"):
        mode = "best5_plus_6th"
        formula = "HKU selection-principle Best 5 (6th may count under some principles) — confirm annually."

    return {
        "mode": mode,
        "scaleNote": scale_note,
        "scoreScale": scale,
        "multipliers": {k: v for k, v in multipliers.items() if v and v != 1} if uni != "CityU" else multipliers,
        "preferredSubjects": preferred,
        "defaultMultiplier": 1,
        "formulaNote": formula,
        "bonusNote": "Confirm official programme weightings each cycle; counselling defaults documented in formulaNote/scoreScale.",
    }


def main() -> None:
    extracted = json.loads((ROOT / "src/data/extracted_af.json").read_text())
    subject = json.loads((ROOT / "src/data/subject_levels.json").read_text())["byCode"]
    intros_path = ROOT / "src/data/programme_intros.json"
    intros = json.loads(intros_path.read_text())["byCode"] if intros_path.exists() else {}
    official_path = ROOT / "src/data/official_weightings.json"
    official = json.loads(official_path.read_text())["byCode"] if official_path.exists() else {}

    programmes = []
    for rec in extracted["programmes"]:
        code = rec["jupasCode"]
        name = clean_name(rec.get("name", code), code)
        uni = rec["universityShort"]
        disc = infer_discipline(name)
        if code in ("JS5101", "JS5102", "JS5103", "JS5118", "JS5181"):
            disc = "Science"
        if code.startswith("JS52") or code in ("JS5711", "JS5901"):
            disc = "Engineering"
        if code.startswith("JS53"):
            disc = "Business"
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
            # Drop bogus HKUST "median" that is actually a subject level or Highest Attainable
            if uni == "HKUST" and slot.get("median") is not None and slot["median"] <= 8:
                slot["median"] = None
            if uni == "HKUST" and slot.get("lq") is not None and slot["lq"] <= 8:
                slot["lq"] = None
            src = levels_by_year.get(str(y))
            if src:
                slot["subjectLevels"] = src.get("subjectLevels") or []
                # For early HKUST years, subject tables may carry a trailing weighted score
                # into subject_levels extract — only fill overall median when still empty
                # and the src median looks like a weighted total (>8).
                if slot.get("median") is None and src.get("median") is not None and src["median"] > 8:
                    slot["median"] = src["median"]
                if slot.get("lq") is None and src.get("lq") is not None and src["lq"] > 8:
                    slot["lq"] = src["lq"]
                if slot.get("uq") is None and src.get("uq") is not None and src["uq"] > 8:
                    slot["uq"] = src["uq"]
            else:
                slot["subjectLevels"] = []
            admissions.append(slot)

        prog_url, adm_url = UNI_LINKS.get(uni, ("https://www.jupas.edu.hk/", "https://www.jupas.edu.hk/"))
        intro_rec = intros.get(code) or {}
        intro = intro_rec.get("intro") or (
            f"{name} at {rec['university']} is a JUPAS undergraduate programme. "
            f"Students learn core knowledge and skills in {disc.lower()}, with admissions "
            f"referenced to JUPAS AF Median/LQ (2016–2025) under the institution’s published scale."
        )
        jupas_link = intro_rec.get("url") or f"https://www.jupas.edu.hk/en/programmes-offered/"
        weighting = default_weighting(disc, uni, scale, code)
        if code in official:
            # Official / AF-documented overlay wins over discipline generics
            ov = official[code]
            weighting = {
                **weighting,
                **{k: v for k, v in ov.items() if k != "source"},
                "bonusNote": ov.get("bonusNote") or weighting.get("bonusNote"),
                "source": ov.get("source"),
            }
        programmes.append(
            {
                "id": code.lower(),
                "jupasCode": code,
                "name": name,
                "university": rec["university"],
                "universityShort": uni,
                "faculty": disc,
                "discipline": disc,
                "intro": intro,
                "highlights": [
                    scale_highlight(weighting.get("scoreScale", scale)),
                    "Chance tier uses AF 2025 (or latest year with stats)",
                ],
                "requirements": default_requirements(disc, uni),
                "weighting": weighting,
                "admissions": admissions,
                "links": {
                    "programme": prog_url,
                    "universityAdmissions": adm_url,
                    "jupas": jupas_link,
                },
                "dataNote": (
                    "Stats from JUPAS AF PDFs 2016–2025. Per-subject DSE grade tables appear when the "
                    "PDF publishes them. Score formula and conversion scale are shown in the weighted "
                    "score panel. Confirm official programme pages each cycle."
                ),
            }
        )

    out = {
        "meta": {
            "title": "WYY JUPAS Dataset (AF 2016–2025 + official weight overlays)",
            "version": "3.2.0",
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
