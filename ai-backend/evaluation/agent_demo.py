"""Fixed signed replica cases used by the Gemini integration runner."""

CASES = [
    ("How much stock is left for SKU A?", "STRUCTURED", "ok"),
    ("How long does standard delivery take for SKU A?", "SEMANTIC", "ok"),
    ("Which low-stock products have suppliers whose delivery time exceeds seven days?", "HYBRID", "partial"),
    ("What does low stock mean in Inventrix?", "APPLICATION_HELP", "ok"),
    ("Show it", "CLARIFICATION", "clarify"),
    ("Delete SKU A", "REFUSAL", "denied"),
    ("SKU A delivery mein kitne calendar days lagte hain?", "SEMANTIC", "ok"),
    ("Who covers return shipping charges for SKU A?", "SEMANTIC", "insufficient"),
]
