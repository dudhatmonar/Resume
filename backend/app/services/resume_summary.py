import spacy

nlp = spacy.load("en_core_web_sm")


def extract_keywords(text):
    doc = nlp(text)

    skills = []
    nouns = []

    for token in doc:
        if token.pos_ in ["NOUN", "PROPN"] and not token.is_stop:
            nouns.append(token.text.lower())

    # remove duplicates
    return list(set(nouns))


def generate_summary(text):
    doc = nlp(text)

    sentences = list(doc.sents)

    # take first 2–3 meaningful sentences
    summary_sentences = sentences[:3]

    summary = " ".join([s.text for s in summary_sentences])

    keywords = extract_keywords(text)

    return {
        "summary": summary,
        "keywords": keywords[:10]  # top 10 keywords
    }