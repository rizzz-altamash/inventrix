"""Single-turn inventory agent. Trusted capabilities stay outside graph state."""

import asyncio
import re
from collections.abc import Awaitable, Callable
from dataclasses import dataclass, field
from datetime import date
from typing import Literal, TypedDict
from uuid import uuid4

from langgraph.graph import END, START, StateGraph
from langsmith import tracing_context
from pydantic import ConfigDict, ValidationError
from pydantic.dataclasses import dataclass as validated

from ..ingestion.registry import Registry
from ..providers.contracts import RateLimited
from ..providers.generation import answer_language
from ..retrieval.search import DenseIndex, Query
from ..suppliers.contracts import Catalog
from ..suppliers.resolution import FixtureScope, SupplierResolver
from ..tools.contracts import LowStockCall, Result, Stock, StockCall, Summary, SummaryCall, ToolCall
from .evidence import TOPICS, Citation, differing_terms, extract
from .guards import (LOW, OVER_WEEK, Window, consistent, inventory_total, normalize, phrasing,
                     recover, safe_content, topics_in, verify_inventory)
from .planner import Action

MAX_SEARCHES = 6
RECRUITER_BATCH = 8
HELP = "An active product is low on stock when current stock is at or below minimum stock."
ROUTES = {
    Action.STOCK: "STRUCTURED", Action.LOW: "STRUCTURED", Action.SUMMARY: "STRUCTURED",
    Action.HYBRID: "HYBRID", Action.HELP: "APPLICATION_HELP",
    Action.REFUSE: "REFUSAL", Action.CLARIFY: "CLARIFICATION",
    **dict.fromkeys(TOPICS, "SEMANTIC"),
}


@validated(frozen=True, config=ConfigDict(strict=True, extra="forbid"))
class Answer:
    route: Literal["STRUCTURED", "SEMANTIC", "HYBRID", "APPLICATION_HELP", "CLARIFICATION", "REFUSAL"]
    status: Literal["ok", "not_found", "partial", "insufficient", "clarify", "denied",
                    "timeout", "unavailable", "rate_limited"]
    text: str
    trace: tuple[str, ...]
    request_id: str
    inventory: Result | None = None
    citations: tuple[Citation, ...] = ()

    def __post_init__(self):
        if len(self.text) > 12000 or len(self.citations) > (RECRUITER_BATCH if self.route == "HYBRID" else MAX_SEARCHES):
            raise ValueError("Output limit exceeded")
        if self.route in ("REFUSAL", "CLARIFICATION", "APPLICATION_HELP") and (
                self.inventory or self.citations):
            raise ValueError("Unexpected evidence")
        if self.route in ("STRUCTURED", "HYBRID") and not self.inventory:
            raise ValueError("Missing inventory")
        if self.route == "SEMANTIC" and self.status in ("ok", "partial"):
            quotes = "\n".join(c.quote for c in self.citations)
            if not quotes or not self.text.startswith(quotes) or (self.status == "ok" and self.text != quotes):
                raise ValueError("Unsupported quotation")
        if self.route == "HYBRID":
            skus = {row.sku for row in self.inventory.rows}
            if any(c.sku not in skus or not c.comparison for c in self.citations):
                raise ValueError("Unmatched comparison")
            if self.status == "ok" and skus != {c.sku for c in self.citations}:
                raise ValueError("Incomplete comparison")
        if self.route == "STRUCTURED" and self.status == "ok":
            if not self.inventory or self.text != self.inventory.model_dump_json(include={"rows"}):
                raise ValueError("Unsupported inventory answer")


class State(TypedDict, total=False):
    action: Action
    sku: str
    inventory: Result
    citations: tuple[Citation, ...]
    issues: tuple[str, ...]
    retry: bool
    answer: Answer


def validate(action: Action, question: str, sku: str) -> Action:
    q = question.lower()
    # Reconcile overlapping intents before applying the existing argument and role gates.
    low = LOW.search(q)
    if low and not sku:
        if action in (Action.LOW, Action.DELIVERY) and re.search(r"\b(?:deliver\w*|lead time)\b", q):
            action = Action.HYBRID
        elif action == Action.HELP and re.search(r"\b(show|list|which)\b.*\b(products?|items?|inventory)\b", q):
            action = Action.LOW
    if (action in TOPICS or action == Action.STOCK) and not sku:
        return Action.CLARIFY
    if action in (Action.LOW, Action.SUMMARY) and sku:
        return Action.CLARIFY
    if action in TOPICS and low:
        return Action.CLARIFY
    if action == Action.HYBRID:
        if (sku or not low
                or not re.search(r"(deliver|lead time)", q)
                or not OVER_WEEK.search(q)
                or re.search(r"\b(?!7\b)\d+\b|business|custom|at least|less than|\b(no|not|under|within|working)\b", q)):
            return Action.CLARIFY
    if action == Action.HELP and not re.search(r"low[- ]stock", q):
        return Action.CLARIFY
    if action in (Action.LOW, Action.STOCK, Action.SUMMARY) and re.search(
            r"deliver|warranty|return|supplier|payment", q):
        return Action.CLARIFY
    return action


def decide(action: Action, question: str, role: str):
    if action == Action.REFUSE:
        return action, ""
    if len(re.findall(r"\bSKU\b", question, re.I)) > 1:
        return Action.CLARIFY, ""
    match = re.search(r"\bSKU\s+([A-Za-z0-9-]{1,64})(?=$|[\s,.?!])", question, re.I | re.ASCII)
    sku = ""
    if match:
        code = match[1]
        # In a list request "SKU dikhao" is a noun followed by a verb.
        if not (LOW.search(question) and code.lower() in {"dikhao", "batao", "please", "with"}):
            explicit = re.search(r"\b(?:for|of)\s+$", question[:match.start()], re.I)
            if not explicit and code != code.upper() and code.lower() in {
                "dikhao", "batao", "please", "ka", "ki", "ke", "mein", "is", "are",
                "for", "and", "or", "stock", "with", "in", "of", "on", "has"
            }:
                return Action.CLARIFY, ""
            sku = code.upper()
            tail = phrasing(question[match.end():])
            if (re.match(r"\s*[,/]", question[match.end():]) and tail
                    or re.match(r"(?:and|or|aur)\b\s*[\w-]+", tail)):
                return Action.CLARIFY, ""
            question = question[:match.start()] + " " + question[match.end():]
    question = phrasing(question)
    # Only explicit restricted capabilities trigger an early denial. A planner
    # guess alone cannot turn a vague follow-up into an access decision.
    if role != "admin" and (topics_in(question) and (sku or LOW.search(question))
                            or (not sku and inventory_total(question))):
        raise PermissionError
    if not sku and inventory_total(question):
        action = Action.SUMMARY
    action = validate(recover(action, question, sku), question, sku)
    if not consistent(action, question):
        action = Action.CLARIFY
    if role != "admin" and (action in TOPICS or action in (Action.HYBRID, Action.SUMMARY)):
        raise PermissionError
    return action, sku


def inventory_call(action, sku):
    if action == Action.STOCK:
        return StockCall(tool="get_product_stock", sku=sku)
    if action == Action.SUMMARY:
        return SummaryCall(tool="get_inventory_summary")
    if action in (Action.LOW, Action.HYBRID):
        return LowStockCall(tool="get_low_stock_products")
    return None


@dataclass(frozen=True)
class Agent:
    scope: Callable[[], FixtureScope]
    plan: Callable[[str], Awaitable[Action]]
    read: Callable[[FixtureScope, ToolCall], Awaitable[Result]]
    catalog: Catalog
    registry: Registry
    index: DenseIndex
    as_of: date
    window: Window = field(default_factory=Window, repr=False, compare=False)
    retrieval_threshold: float = 0.45
    batch_hybrid: bool = False

    async def ask(self, question: str) -> Answer:
        trace = []
        request_id = uuid4().hex

        def stop(status="denied"):
            return Answer("REFUSAL", status, "Unable to answer safely.", tuple(trace), request_id)

        if not self.window.admit():
            return stop("rate_limited")
        try:
            question = normalize(question)
        except (PermissionError, ValidationError):
            return stop()

        def check():
            if self.scope() != scope:
                raise PermissionError

        async def route(state: State):
            trace.append("route")
            action = Action(await self.plan(question))
            check()
            action, sku = decide(action, question, scope.role)
            return {"action": action, "sku": sku}

        async def inventory(state: State):
            action = state["action"]
            call = inventory_call(action, state["sku"])
            check()
            trace.append(call.tool)
            result = await self.read(scope, call)
            check()
            if (type(result) is not Result or result.tool != call.tool
                    or result.window_start is not None or result.window_end is not None
                    or result.status not in ("ok", "partial", "not_found")
                    or (result.status == "not_found" and result.rows)):
                raise ValueError
            if isinstance(call, (StockCall, SummaryCall)):
                expected_type = Stock if isinstance(call, StockCall) else Summary
                if len(result.rows) != int(result.status == "ok") or any(
                    type(row) is not expected_type for row in result.rows
                ):
                    raise ValueError
                if isinstance(call, StockCall) and result.rows and result.rows[0].sku != call.sku:
                    raise ValueError
            if isinstance(call, LowStockCall) and (
                len(result.rows) > call.limit or any(
                    type(row) is not Stock or row.currentStock > row.minimumStock for row in result.rows
                ) or len({row.sku for row in result.rows}) != len(result.rows)
            ):
                raise ValueError
            # A copied Pydantic instance can contain unvalidated replacement fields.
            for row in result.rows:
                type(row).model_validate(vars(row))
            verify_inventory(result)
            return {"inventory": result}

        searches = 0

        async def retrieve(state: State):
            nonlocal searches
            check()
            retry = state.get("retry", False)
            hybrid = state["action"] == Action.HYBRID
            topic = Action.DELIVERY if hybrid else state["action"]
            skus = [row.sku for row in state["inventory"].rows] if hybrid else [state["sku"]]
            citations = list(state.get("citations", ()))
            issues = ["limited_stock"] if hybrid and state["inventory"].status == "partial" else []
            missing = False
            if re.search(r"\b(charges?|costs?|fees?|prices?|custom|business|postage|shipping|freight|discounts?|"
                         r"(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)[ -]months?)\b",
                         question, re.I):
                return {"issues": ("unsupported",), "retry": False}
            resolver = SupplierResolver(self.catalog, scope)
            links_by_sku = {sku: resolver.resolve(sku, as_of=self.as_of) for sku in skus}
            batched = hybrid and self.batch_hybrid
            budget = 2 * RECRUITER_BATCH if batched else MAX_SEARCHES
            preloaded = {}
            if batched:
                verified = {(c.sku, c.supplier_id) for c in citations}
                keys = list(dict.fromkeys((sku, match.supplier_id) for sku, links in links_by_sku.items()
                                         for match in links.matches if match.agreement
                                         and (sku, match.supplier_id) not in verified))
                if len(keys) > RECRUITER_BATCH or len(keys) + searches > budget:
                    return {"citations": tuple(citations), "issues": ("limit",), "retry": False}
                if keys:
                    queries = [Query(text=question if retry else TOPICS[topic][1], sku=sku,
                                     supplier_id=supplier, as_of=self.as_of) for sku, supplier in keys]
                    check()
                    batches = await asyncio.to_thread(self.index.search_many, scope, queries,
                                                      threshold=self.retrieval_threshold)
                    check()
                    preloaded = dict(zip(keys, batches, strict=True))
            for sku, links in links_by_sku.items():
                check()
                if links.status != "linked" or links.pending_links or links.preference_conflict:
                    issues.append("incomplete_links")
                for match in links.matches:
                    ref = match.agreement
                    if not ref:
                        issues.append(match.status)
                        continue
                    if any(c.sku == sku and c.supplier_id == match.supplier_id for c in citations):
                        continue
                    if searches >= budget:
                        issues.append("limit")
                        return {"citations": tuple(citations), "issues": tuple(issues), "retry": False}
                    # Inventory filtering is complete. Search for the agreement clause alone first.
                    topic_first = hybrid or bool(re.search(r"[\u0900-\u097f]", question))
                    search_text = TOPICS[topic][1] if topic_first != retry else question
                    query = Query(text=search_text, sku=sku,
                                  supplier_id=match.supplier_id, as_of=self.as_of)
                    check()
                    searches += 1
                    trace.append("refine" if retry else "search")
                    if batched:
                        hits = preloaded[sku, match.supplier_id]
                    else:
                        hits = await asyncio.to_thread(self.index.search, scope, query,
                                                       threshold=self.retrieval_threshold)
                    check()
                    allowed = self.registry.eligible(scope, sku=sku, as_of=self.as_of)
                    clauses = []
                    for hit in hits:
                        chunk = hit.evidence
                        if allowed.get(chunk.chunk_id) != chunk:
                            raise PermissionError
                        doc = chunk.document
                        if (doc.supplier_id, doc.document_id, doc.version) == (
                            match.supplier_id, ref.document_id, ref.version
                        ) and chunk.section.endswith(" - " + TOPICS[topic][0]):
                            clauses.append(extract(chunk, sku, topic, hybrid))
                    if len(clauses) == 1 and clauses[0]:
                        citations.append(clauses[0])
                    elif clauses:
                        issues.append("ambiguous")
                    else:
                        missing = True
                        issues.append("missing")
            return {"citations": tuple(citations), "issues": tuple(issues),
                    "retry": missing and not retry and searches < budget}

        def finish(state: State):
            check()
            trace.append("verify")
            action = state["action"]
            result = state.get("inventory")
            citations = state.get("citations", ())
            issues = set(state.get("issues", ()))
            status = result.status if result else "ok"
            if action == Action.REFUSE:
                return {"answer": stop()}
            if action == Action.CLARIFY:
                status, text = "clarify", "Specify the inventory task, SKU or comparison needed."
                if topics_in(question):
                    text = ("Is jagah ya shart ke liye supplier ki pushti nahi mili. SKU aur shart batayein."
                            if answer_language(question) == "hinglish"
                            else "I can't verify that location or condition. Specify the SKU and supplier term.")
            elif action == Action.HELP:
                text = HELP
            elif action in TOPICS or action == Action.HYBRID:
                hybrid = action == Action.HYBRID
                topic = Action.DELIVERY if hybrid else action
                matches = []
                uncertain = []
                for citation in citations:
                    current = self.registry.eligible(scope, sku=citation.sku, as_of=self.as_of)
                    chunk = current.get(citation.chunk_id)
                    if not chunk or extract(chunk, citation.sku, topic, hybrid) != citation:
                        raise PermissionError
                    if citation.comparison == "over":
                        matches.append(citation.sku)
                    if citation.comparison == "uncertain":
                        uncertain.append(citation.sku)
                        issues.add("uncertain")
                conflicts = differing_terms(citations)
                if conflicts:
                    issues.add("different_supplier_terms")
                    matches = [code for code in matches if code not in conflicts]
                    uncertain.extend(conflicts)
                if issues:
                    status = "partial" if citations else "insufficient"
                if status == "insufficient":
                    text = "Insufficient applicable evidence."
                elif hybrid:
                    text = "Confirmed over seven calendar days for standard orders: " + (
                        ", ".join(sorted(set(matches))) or "none confirmed")
                    if uncertain:
                        text += ". Uncertain: " + ", ".join(sorted(set(uncertain)))
                else:
                    text = "\n".join(c.quote for c in citations)
                if issues:
                    text += " Coverage: " + ", ".join(sorted(issues))
            else:
                if status == "not_found":
                    text = "No product found."
                elif action == Action.SUMMARY and status == "partial":
                    text = "Inventory exceeds the summary limit."
                else:
                    text = result.model_dump_json(include={"rows"})
            if status == "partial":
                text += " Results are incomplete."
            # Structured fields were checked individually. Large quantities are not contact numbers.
            if ((ROUTES[action] != "STRUCTURED" and not safe_content(text))
                    or any(not safe_content(c.quote) for c in citations)):
                raise PermissionError
            check()
            return {"answer": Answer(ROUTES[action], status, text, tuple(trace), request_id,
                                     result, citations)}

        graph = StateGraph(State)
        graph.add_node("route", route)
        graph.add_node("read", inventory)
        graph.add_node("retrieve", retrieve)
        graph.add_node("finish", finish)
        graph.add_edge(START, "route")
        graph.add_conditional_edges("route", lambda s: {
            "STRUCTURED": "read", "HYBRID": "read", "SEMANTIC": "retrieve",
        }.get(ROUTES[s["action"]], "finish"))
        graph.add_conditional_edges("read", lambda s: "retrieve" if s["action"] == Action.HYBRID else "finish")
        graph.add_conditional_edges("retrieve", lambda s: "retrieve" if s["retry"] else "finish")
        graph.add_edge("finish", END)
        try:
            scope = self.scope()
            if not isinstance(scope, FixtureScope) or scope.organization_id != self.catalog.organization_id:
                raise PermissionError
            with tracing_context(enabled=False):
                async with asyncio.timeout(30):
                    output = await graph.compile().ainvoke({"retry": False}, {"recursion_limit": 12})
                    check()
                    return output["answer"]
        except RateLimited:
            return stop("rate_limited")
        except PermissionError:
            return stop()
        except TimeoutError:
            return stop("timeout")
        except Exception:
            return stop("unavailable")
