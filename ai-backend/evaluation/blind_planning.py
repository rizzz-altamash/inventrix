"""Question-only planner capture. No provider initialization or answer keys here."""

from app.agents.guards import normalize
from app.agents.planner import Action


async def capture(questions, planner):
    """Freeze raw decisions before application routing or adjudication."""
    if type(questions) is not tuple or not all(type(q) is str for q in questions):
        raise TypeError("Supply a tuple of questions only")
    decisions = []
    for question in questions:
        try:
            prompt = normalize(question)
        except PermissionError:
            decisions.append(None)  # Pre-planner refusal, excluded from model accuracy.
            continue
        decisions.append(Action(await planner(prompt)).value)
    return tuple(decisions)
