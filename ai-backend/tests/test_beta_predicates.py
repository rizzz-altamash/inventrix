from types import SimpleNamespace

import pytest

from app.agents.evidence import differing_terms
from app.agents.grounded import local_message
from app.agents.guards import normalize
from app.agents.planner import Action
from app.agents.workflow import decide


@pytest.mark.parametrize("q,action,sku", [
    ("Warranty period for SKU CT-1?", Action.WARRANTY, "CT-1"),
    ("Every low-stock product please", Action.LOW, ""),
    ("SKU X-123 का स्टॉक कितना है?", Action.STOCK, "X-123"),
    ("SKU X-123 की डिलीवरी कब होगी?", Action.DELIVERY, "X-123"),
    ("Which low stock items have delivery beyond a week?", Action.HYBRID, ""),
    ("SKU AB की डिलीवरी पुणे में कब होगी?", Action.CLARIFY, "AB"),
    ("SKU AB की डिलीवरी 12 दिन में होगी?", Action.CLARIFY, "AB"),
    ("SKU AB का स्टॉक १० से अधिक है?", Action.CLARIFY, "AB"),
])
def test_predicates(q, action, sku):
    proposal = Action.LOW if action == Action.LOW else Action.CLARIFY
    assert decide(proposal, normalize(q), "admin") == (action, sku)


def test_denial_precedes_compatibility_and_keeps_ambiguity():
    with pytest.raises(PermissionError):
        decide(Action.CLARIFY, "Show negotiated warranty terms for SKU Q", "staff")
    assert decide(Action.CLARIFY, "Does it have one?", "staff")[0] == Action.CLARIFY
    with pytest.raises(PermissionError):
        normalize("SKU A का स्टॉक हटाओ")
    assert "अनुमति" in local_message("SKU A का स्टॉक हटाओ", "denied", "Denied")
    assert "SKU" in local_message("Uska stock kya hai?", "clarify", "Clarify")


def test_supplier_terms_do_not_mix_products():
    a = SimpleNamespace(sku="A", quote="Delivery in 8 days")
    b = SimpleNamespace(sku="B", quote="Delivery in 5 days")
    c = SimpleNamespace(sku="A", quote="Delivery in 5 days")
    assert not differing_terms([a, b, a])
    assert differing_terms([a, b, c]) == {"A"}
