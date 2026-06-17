def calculate_match_score(
    job_skills,
    candidate_skills
):

    job_set = set(
        skill.lower()
        for skill in job_skills
    )

    candidate_set = set(
        skill.lower()
        for skill in candidate_skills
    )

    matched = list(
        job_set.intersection(
            candidate_set
        )
    )

    missing = list(
        job_set.difference(
            candidate_set
        )
    )

    score = 0

    if len(job_set) > 0:

        score = (
            len(matched)
            /
            len(job_set)
        ) * 100

    return {
        "score": round(score, 2),
        "matched_skills": matched,
        "missing_skills": missing
    }