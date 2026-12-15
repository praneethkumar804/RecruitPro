import logging
import re
import io
from typing import Dict, List, Set, Any

try:
    import pypdf
except ImportError:
    pypdf = None

from jobs.ai_analyzer import COMMON_SKILLS, extract_skills_from_text, normalize_text

logger = logging.getLogger(__name__)

ACTION_VERBS = {
    "achieved", "acquired", "administered", "analyzed", "architected", "automated",
    "built", "collaborated", "compiled", "composed", "configured", "constructed",
    "coordinated", "created", "customized", "debugged", "decreased", "delivered",
    "deployed", "designed", "developed", "devised", "directed", "documented",
    "engineered", "enhanced", "established", "evaluated", "executed", "expanded",
    "expedited", "formulated", "founded", "generated", "guided", "implemented",
    "improved", "increased", "initiated", "innovated", "installed", "instituted",
    "integrated", "introduced", "invented", "investigated", "launched", "led",
    "maintained", "managed", "maximized", "mentored", "migrated", "minimized",
    "modernized", "monitored", "negotiated", "optimized", "orchestrated", "organized",
    "overhauled", "oversaw", "performed", "pioneered", "planned", "produced",
    "programmed", "promoted", "proposed", "published", "rebuilt", "redesigned",
    "reduced", "refactored", "refined", "remodeled", "reorganized", "resolved",
    "restructured", "revamped", "reviewed", "scaled", "scheduled", "secured",
    "simplified", "solved", "spearheaded", "standardized", "streamlined", "strengthened",
    "supervised", "tested", "tracked", "trained", "transformed", "troubleshot",
    "unified", "upgraded", "validated", "verified"
}

STANDARD_SECTIONS = [
    {
        "name": "Contact Information",
        "patterns": [r"[\w\.-]+@[\w\.-]+\.\w+", r"\+?\d[\d\s\-\(\)]{8,}\d"],
        "description": "Email address and phone number for recruiters to reach you."
    },
    {
        "name": "Professional Summary",
        "patterns": [r"\b(professional\s+summary|summary|profile|about\s+me|career\s+objective|objective)\b"],
        "description": "Short overview of your experience, specializations, and career focus."
    },
    {
        "name": "Work Experience",
        "patterns": [r"\b(work\s+experience|professional\s+experience|experience|employment\s+history|career\s+history)\b"],
        "description": "Past roles, responsibilities, and achievements."
    },
    {
        "name": "Skills & Technologies",
        "patterns": [r"\b(skills|technical\s+skills|core\s+competencies|technologies|tools\s+and\s+technologies|expertise)\b"],
        "description": "List of technical tools, programming languages, and industry skills."
    },
    {
        "name": "Education",
        "patterns": [r"\b(education|academic\s+background|degrees|qualifications|university|college|bachelor|master|b\.tech|b\.e|m\.s)\b"],
        "description": "Degrees, certifications, and academic qualifications."
    },
    {
        "name": "Projects",
        "patterns": [r"\b(projects|key\s+projects|academic\s+projects|personal\s+projects|portfolio)\b"],
        "description": "Real-world applications, open-source work, and practical demonstrations."
    }
]


def extract_text_from_file(file_obj) -> str:
    """
    Extract readable text from uploaded file object or file path.
    Supports PDF (via pypdf and fallback stream reader) and plain text.
    """
    if file_obj is None:
        return ""

    # If it's a file path string
    if isinstance(file_obj, str):
        try:
            with open(file_obj, "rb") as f:
                return _read_bytes_content(f.read(), file_obj)
        except Exception:
            logger.exception("Failed to read resume file from path %s", file_obj)
            return ""

    # If it's a Django UploadedFile or file-like object
    try:
        # Seek to start if possible
        if hasattr(file_obj, "seek"):
            file_obj.seek(0)
        raw_bytes = file_obj.read()
        if hasattr(file_obj, "seek"):
            file_obj.seek(0)

        filename = getattr(file_obj, "name", "")
        return _read_bytes_content(raw_bytes, filename)
    except Exception:
        logger.exception("Failed to read uploaded resume file %s", getattr(file_obj, "name", "<unknown>"))
        return ""


def _read_bytes_content(raw_bytes: bytes, filename: str = "") -> str:
    if not raw_bytes:
        return ""

    text = ""
    # Try pypdf for PDF
    if filename.lower().endswith(".pdf") or raw_bytes.startswith(b"%PDF"):
        if pypdf:
            try:
                reader = pypdf.PdfReader(io.BytesIO(raw_bytes))
                pages_text = []
                for page in reader.pages:
                    pt = page.extract_text()
                    if pt:
                        pages_text.append(pt)
                text = "\n".join(pages_text)
            except Exception:
                logger.warning("pypdf failed to extract text from %s", filename or "<bytes>", exc_info=True)

        # If pypdf failed or produced very little text, try stream extraction
        if not text or len(text.strip()) < 50:
            try:
                matches = re.findall(rb"[\x20-\x7E\s]{4,}", raw_bytes)
                ascii_text = b"\n".join(matches).decode("ascii", errors="ignore")
                if len(ascii_text.strip()) > len(text.strip()):
                    text = ascii_text
            except Exception:
                logger.warning("Fallback ASCII extraction failed for %s", filename or "<bytes>", exc_info=True)

    if not text:
        # Try decoding as utf-8 / latin-1
        try:
            text = raw_bytes.decode("utf-8", errors="ignore")
        except Exception:
            text = raw_bytes.decode("latin-1", errors="ignore")

    return text.strip()


def analyze_ats(
    resume_text: str,
    target_job_title: str = "",
    target_job_description: str = ""
) -> Dict[str, Any]:
    """
    Computes a comprehensive ATS score (0-100) and actionable diagnostics.
    """
    clean_resume = resume_text or ""
    words = clean_resume.split()
    word_count = len(words)
    normalized_resume = normalize_text(clean_resume)

    # 1. Section Structure Audit (25 points)
    sections_detected = []
    sections_missing = []
    for sec in STANDARD_SECTIONS:
        found = False
        for pat in sec["patterns"]:
            if re.search(pat, clean_resume, re.IGNORECASE):
                found = True
                break
        if found:
            sections_detected.append(sec["name"])
        else:
            sections_missing.append({
                "name": sec["name"],
                "description": sec["description"]
            })

    structure_score = int((len(sections_detected) / len(STANDARD_SECTIONS)) * 100)

    # 2. Action Verbs & Metrics (20 points)
    found_verbs = set()
    for verb in ACTION_VERBS:
        if re.search(rf"\b{verb}\b", normalized_resume):
            found_verbs.add(verb.title())

    # Detect numbers, percentages, metrics ($50k, 25%, 3x, 500+)
    metrics_matches = re.findall(
        r"(?:\$?\d+(?:,\d+)*(?:\.\d+)?\s*(?:%|\+|k|m|x|million|billion|users|clients|projects|team\s+members)?\b)",
        clean_resume,
        re.IGNORECASE
    )
    # Filter out plain years (e.g. 2020, 2024)
    meaningful_metrics = [
        m.strip() for m in metrics_matches
        if not re.match(r"^20[0-2]\d$", m.strip()) and len(m.strip()) > 1
    ]

    verb_score = min(len(found_verbs) * 12, 100)
    metric_score = min(len(meaningful_metrics) * 15, 100)
    action_verbs_score = int(0.6 * verb_score + 0.4 * metric_score)

    # 3. Formatting & Length (15 points)
    length_score = 0
    if 300 <= word_count <= 1200:
        length_score = 100
    elif 150 <= word_count < 300:
        length_score = 65
    elif 1200 < word_count <= 1800:
        length_score = 75
    elif word_count > 0:
        length_score = 40
    else:
        length_score = 0

    has_email = bool(re.search(r"[\w\.-]+@[\w\.-]+\.\w+", clean_resume))
    has_phone = bool(re.search(r"\+?\d[\d\s\-\(\)]{8,}\d", clean_resume))
    contact_score = 100 if (has_email and has_phone) else 60 if (has_email or has_phone) else 20
    formatting_score = int(0.6 * length_score + 0.4 * contact_score)

    # 4. Keyword & Skill Matching (40 points)
    resume_skills = extract_skills_from_text(clean_resume)
    job_skills = set()
    matched_skills = []
    missing_skills = []

    target_context = f"{target_job_title} {target_job_description}".strip()
    if target_context:
        job_skills = extract_skills_from_text(target_context)
        if not job_skills:
            # Fallback to key words from job text
            raw_tokens = [
                w.title() for w in re.findall(r"\b[a-zA-Z]{3,}\b", target_context.lower())
                if w not in {"the", "and", "for", "with", "that", "this", "from", "have", "will", "role", "team"}
            ]
            job_skills = set(raw_tokens[:8])

        matched_skills = sorted(list(job_skills.intersection(resume_skills)))
        missing_skills = sorted(list(job_skills.difference(resume_skills)))

        if len(job_skills) > 0:
            keywords_score = int((len(matched_skills) / len(job_skills)) * 100)
        else:
            keywords_score = 70
    else:
        # General ATS readiness based on skills found
        matched_skills = sorted(list(resume_skills))
        missing_skills = []
        if len(resume_skills) >= 8:
            keywords_score = 95
        elif len(resume_skills) >= 5:
            keywords_score = 80
        elif len(resume_skills) >= 3:
            keywords_score = 65
        elif len(resume_skills) >= 1:
            keywords_score = 45
        else:
            keywords_score = 20

    # Composite ATS Score (Weighted)
    # 40% keywords, 25% structure, 20% action verbs/metrics, 15% formatting
    overall_ats = int(
        (0.40 * keywords_score) +
        (0.25 * structure_score) +
        (0.20 * action_verbs_score) +
        (0.15 * formatting_score)
    )
    overall_ats = max(min(overall_ats, 100), 10 if word_count > 50 else 5)

    # Rating Tier
    if overall_ats >= 80:
        tier = "ATS Optimized"
        summary = "Your resume is highly optimized for modern ATS systems and recruiter screening!"
        badge_color = "#16a34a"  # green
    elif overall_ats >= 60:
        tier = "Competitive"
        summary = "Good foundation. A few keyword, metrics, or structural tweaks can noticeably boost interview callbacks."
        badge_color = "#d97706"  # amber
    else:
        tier = "Needs Optimization"
        summary = "Resume lacks critical ATS keywords, standard sections, or measurable results."
        badge_color = "#dc2626"  # red

    # Strengths
    strengths = []
    if len(sections_detected) >= 5:
        strengths.append(f"Clear structural layout: found {len(sections_detected)} standard ATS sections.")
    if len(found_verbs) >= 6:
        strengths.append(f"Strong action-driven language: {len(found_verbs)} impactful action verbs detected.")
    if len(meaningful_metrics) >= 3:
        strengths.append(f"Quantifiable impact: detected {len(meaningful_metrics)} quantified metrics/achievements.")
    if len(matched_skills) >= 4:
        strengths.append(f"Strong skill density: {len(matched_skills)} core technical skills matched.")
    if 350 <= word_count <= 1000:
        strengths.append(f"Ideal length: {word_count} words fits standard 1-2 page ATS screening criteria.")

    # Actionable Suggestions
    suggestions = []
    if missing_skills:
        suggestions.append(
            f"Add missing target skills: {', '.join(missing_skills[:4])}."
        )
    if sections_missing:
        missing_names = [s["name"] for s in sections_missing[:2]]
        suggestions.append(f"Add dedicated sections for: {', '.join(missing_names)}.")
    if len(found_verbs) < 5:
        suggestions.append("Start bullet points with high-impact action verbs (e.g. Architected, Optimized, Spearheaded, Automated).")
    if len(meaningful_metrics) < 3:
        suggestions.append("Add quantifiable metrics to your work bullets (e.g., 'improved latency by 35%', 'reduced costs by $12k').")
    if word_count < 300:
        suggestions.append(f"Resume is short ({word_count} words). Elaborate on project deliverables and specific technologies used.")
    elif word_count > 1200:
        suggestions.append(f"Resume is long ({word_count} words). Condense older positions to stay within 1-2 pages.")
    if not (has_email and has_phone):
        suggestions.append("Ensure both your email address and phone number are clearly visible in the header.")

    return {
        "ats_score": overall_ats,
        "tier": tier,
        "badge_color": badge_color,
        "summary": summary,
        "breakdown": {
            "keywords_score": keywords_score,
            "structure_score": structure_score,
            "action_verbs_score": action_verbs_score,
            "formatting_score": formatting_score,
        },
        "sections_detected": sections_detected,
        "sections_missing": [s["name"] for s in sections_missing],
        "matched_skills": matched_skills,
        "missing_skills": missing_skills,
        "action_verbs_found": sorted(list(found_verbs))[:12],
        "metrics_detected_count": len(meaningful_metrics),
        "word_count": word_count,
        "strengths": strengths or ["Resume submitted in readable format."],
        "suggestions": suggestions or ["Resume looks well formatted and aligned with industry standards!"]
    }
