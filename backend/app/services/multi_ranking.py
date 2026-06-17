from app.services.ranking_service import calculate_match_score


def rank_multiple_resumes(resume_list, job_description):
    results = []

    for resume in resume_list:
        score = calculate_match_score(resume["text"], job_description)

        results.append({
            "file_name": resume["file_name"],
            "score": score
        })

    # sort by highest score
    results = sorted(results, key=lambda x: x["score"], reverse=True)

    return results