import re
from typing import Dict, List, Set, Any

COMMON_SKILLS = {
    # Languages
    "python", "javascript", "typescript", "java", "c++", "c#", "golang", "go",
    "rust", "ruby", "php", "swift", "kotlin", "sql", "html", "css",
    # Frontend
    "react", "react.js", "vue", "vue.js", "angular", "next.js", "redux",
    "tailwind", "tailwind css", "sass", "vite", "webpack", "responsive design",
    # Backend
    "django", "django rest framework", "drf", "fastapi", "flask", "node.js",
    "express", "spring boot", "graphql", "rest api", "celery", "gunicorn",
    # Databases
    "mysql", "postgresql", "postgres", "sqlite", "mongodb", "redis",
    "elasticsearch", "dynamodb",
    # Cloud & DevOps
    "docker", "kubernetes", "aws", "azure", "gcp", "google cloud", "ci/cd",
    "git", "github", "linux", "nginx", "terraform",
    # Testing & Architecture
    "pytest", "jest", "unit testing", "microservices", "system design",
    "agile", "scrum", "jira",
    # Data & AI
    "machine learning", "deep learning", "pytorch", "tensorflow", "nlp",
    "pandas", "numpy", "scikit-learn", "data analysis", "llm", "ai",
}


def normalize_text(text: str) -> str:
    if not text:
        return ""
    return re.sub(r"[^\w\s\+\#\.\-]", " ", text.lower())


def extract_skills_from_text(text: str) -> Set[str]:
    cleaned = normalize_text(text)
    words = set(cleaned.split())
    found_skills = set()

    for skill in COMMON_SKILLS:
        # Check single word or multi-word phrase
        if " " in skill:
            if f" {skill} " in f" {cleaned} ":
                found_skills.add(skill.title())
        elif "." in skill:
            if skill in cleaned:
                found_skills.add(skill.title())
        else:
            if skill in words:
                found_skills.add(skill.title())

    return found_skills


def analyze_job_fit(job_title: str, job_description: str, candidate_text: str) -> Dict[str, Any]:
    job_full_text = f"{job_title} {job_description}"
    job_skills = extract_skills_from_text(job_full_text)
    candidate_skills = extract_skills_from_text(candidate_text)

    # If job description didn't list common tech keywords, extract prominent words
    if not job_skills:
        words = [w for w in re.findall(r"\b[a-zA-Z]{3,}\b", job_full_text.lower())
                 if w not in {"the", "and", "for", "with", "that", "this", "from", "have", "will"}]
        job_skills = {w.title() for w in words[:8]}

    matched = sorted(list(job_skills.intersection(candidate_skills)))
    missing = sorted(list(job_skills.difference(candidate_skills)))
    additional = sorted(list(candidate_skills.difference(job_skills)))

    if len(job_skills) > 0:
        base_score = int((len(matched) / len(job_skills)) * 100)
    else:
        base_score = 60

    # Minimum score threshold for encouragement, cap at 100
    match_score = max(min(base_score, 100), 20 if candidate_skills else 10)

    if match_score >= 80:
        tier = "Excellent Match"
        summary = "Your profile closely aligns with what this hiring team is looking for!"
    elif match_score >= 50:
        tier = "Good Match"
        summary = "You have several core qualifications. Addressing missing skills could boost your interview chances."
    else:
        tier = "Potential Match"
        summary = "This role has some skill gaps compared to your current profile. Tailoring your application will help."

    recommendations = []
    if missing:
        missing_preview = ", ".join(missing[:3])
        recommendations.append(
            f"Highlight any experience or side projects involving {missing_preview}."
        )
    if matched:
        recommendations.append(
            f"Emphasize your strong hands-on work with {', '.join(matched[:3])} in your cover letter."
        )
    recommendations.append(
        "Ensure your latest resume showcases measurable results and real-world project impact."
    )

    return {
        "match_score": match_score,
        "tier": tier,
        "summary": summary,
        "job_skills": sorted(list(job_skills)),
        "matched_skills": matched,
        "missing_skills": missing,
        "additional_skills": additional,
        "recommendations": recommendations,
    }
