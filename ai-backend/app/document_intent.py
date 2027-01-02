"""Small vocabulary shared by attachment routing and cited extractive answers."""

import re

TOPICS = {
    "delivery": "delivery deliveries deliver delivered shipping shipment dispatch arrival lead-time",
    "payment": "payment payments pay paid payable invoice invoices billing bhugtan",
    "cancellation": "cancel cancellation cancellations canceling cancelling cancelled canceled termination",
    "warranty": "warranty warranties guarantee guarantees",
    "returns": "return returns returned refund refunds replacement exchange",
    "exceptions": "exception exceptions except excluded exclusions excludes excluding unless however",
}
VOCAB = {word: topic for topic, words in TOPICS.items() for word in words.split()}
FILES = set("pdf pdfs file files document documents attachments attachment".split())


def words(text):
    return set(re.findall(r"[a-z]+", text.casefold()))


def topics(text):
    found = {VOCAB[w] for w in words(text) if w in VOCAB}
    if re.search(r"\blead[ -]time\b", text, re.I):
        found.add("delivery")
    return found


# Keep unknown words, names and numbers as constraints, including locations.
_QUESTION = FILES | set(VOCAB) | set("""
    what is are does the a an for of in on about from to with how much many long
    can i you tell me show please this that these those item product my uploaded
    summarize summarise summary highlights brief only conditions aur compare comparison both all across two three and or between times time period
    take takes days day months years order orders policy policies terms term window
    ka ki ke hisaab se mein kya kitne kitni kitna din hai hain hogi hoga batao dono
    reply answer english hinglish kindly
""".split())


def terms(text):
    return set(re.findall(r"\w+", text.casefold()))


def constraints(question):
    # Timing synonyms describe a topic, not a supplier or location. Keep
    # identifiers, numbers and qualifiers outside these phrases mandatory.
    text = re.sub(r"\blead[ -]time\b", "delivery", question, flags=re.I)
    text = re.sub(r"\b(delivery|shipping|dispatch|payment|warranty|return) "
                  r"(?:schedule|timeline|duration)\b", r"\1", text, flags=re.I)
    return terms(text) - _QUESTION


def singular_reference(question):
    return bool(re.search(r"\b(?:this|that|it|yeh?|iska|iski)\b(?!\s+(?:pdf|document|file|order)\b)",
                          question, re.I))


def intent(question, has_grant):
    q = question.casefold()
    tokens = words(q)
    files = tokens & FILES
    if (tokens & {"reserve", "allocate", "deduct", "decrement", "increment"}
            or re.search(r"\b(?:create|place|submit|book)\b.*\border\b", q)):
        return "deny"
    if has_grant:
        if re.search(r"\bfulfill?\w*\b|\b(?:fill|meet|complete)\b.*\border\b", q):
            return "fulfil"
        if tokens & set("inventory stock stocks warehouse available availability uplabdh bacha bache low quantity quantities qty units unit".split()):
            return "compare"
        return "clarify"
    if (tokens & set("summary summaries summarize summarise overview highlights highlight saar gist brief".split())
            or re.search(r"\b(main points?|key (points?|details|takeaways)|short mein|what (is|are) .*about)\b", q)
            or (files and not topics(q) and re.search(
                r"\b(what(?:'s| is) (in|inside)|what do .* (say|contain)|kya (hai|likha)|ke baare mein batao)\b", q))):
        return "summary"
    # Identify the counted noun. A file mentioned as a source is not itself the subject.
    if files and not topics(q) and not tokens & set("days din months items item products product pages units suppliers clauses terms".split()):
        if (tokens & {"list", "which", "names", "name", "kaun", "kon", "count"}
                or re.search(r"\b(?:how many|number of|kitn[aei])\s+(?:(?:uploaded|attached|my|total|mere)\s+)*(?:pdfs?|files?|documents?|attachments?)\b", q)
                or re.search(r"\b(?:pdfs?|files?|documents?|attachments?)\s+kitn[aei]\b", q)):
            return "files"
    if (tokens & {"help"} or (tokens & {"upload", "attach"} and "kaise" in tokens)
            or re.search(r"\bhow (?:do i|to|can i)\b.*\b(?:upload|attach)\b", q)):
        return "help"
    if singular_reference(q) and not topics(q):
        return "clarify"
    return None
