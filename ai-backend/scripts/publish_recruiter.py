"""One-time, create-only demo publication. Local validation is the default."""

import argparse
import asyncio
import json
import os
import warnings
from getpass import GetPassWarning, getpass
from pathlib import Path

from dotenv import dotenv_values

from pymongo import AsyncMongoClient
from pymongo.errors import DuplicateKeyError

from app.recruiter import Recruiter
from app.retrieval.cloud import RECRUITER, WORKSPACE, cloud_client, ensure_collection, publish
from app.retrieval.gemini import GeminiEncoder, gemini_encoder
from app.tools.contracts import SummaryCall


async def seed(products, rows):
    inserted = 0
    for sku, stock in rows.items():
        record = {"_id": sku, "dataset": RECRUITER, **stock.model_dump()}
        current = await products.find_one({"_id": sku})
        if current is None:
            try:
                await products.insert_one(record)
                inserted += 1
                continue
            except DuplicateKeyError:
                current = await products.find_one({"_id": sku})
        if current != record:
            raise ValueError("Conflicting demo inventory")
    return inserted


def secret(name):
    with warnings.catch_warnings():
        warnings.simplefilter("error", GetPassWarning)
        return os.getenv(name) or getpass(name + " (hidden)> ")


async def check(config):
    # Use runtime readers, never the operator keys, for the final readiness check.
    with cloud_client(config["QDRANT_URL"], config["QDRANT_READ_API_KEY"]) as cloud:
        async with AsyncMongoClient(config["MONGODB_READONLY_URI"], serverSelectionTimeoutMS=6000) as db:
            demo = Recruiter(GeminiEncoder(None), cloud, db.get_default_database().recruiter_products)
            try:
                demo.connect()
                agreements = "verified"
            except Exception:
                agreements = "check_collection_and_read_access"
            try:
                await demo.read(demo.scope(demo.rows), SummaryCall(tool="get_inventory_summary"))
                inventory = "verified"
            except Exception:
                inventory = "check_seed_and_read_access"
            finally:
                demo.close()
    ready = agreements == inventory == "verified"
    print(json.dumps({"agreements": agreements, "inventory": inventory, "ready": ready}))
    if not ready:
        raise SystemExit(1)


async def main():
    parser = argparse.ArgumentParser()
    action = parser.add_mutually_exclusive_group()
    action.add_argument("--publish", action="store_true")
    action.add_argument("--check", action="store_true")
    args = parser.parse_args()
    corpus = Recruiter(None, None, None)
    scope = corpus.originals()
    if len(corpus.rows) != 8 or len(corpus.registry.indexable(scope)) != 40:
        raise ValueError("Incomplete sample corpus")
    print(json.dumps({"validated_pdfs": 8, "sections": 40, "target": RECRUITER}))
    if not (args.publish or args.check):
        return
    config = {**dotenv_values(Path(__file__).resolve().parents[1] / ".env"), **os.environ}
    if args.check:
        return await check(config)
    url = config.get("QDRANT_URL") or input("Qdrant Cloud HTTPS endpoint> ").strip()
    key = secret("QDRANT_INGEST_API_KEY")
    mongo = secret("MONGODB_INGEST_URI")
    gemini = config.get("GEMINI_API_KEY") or secret("GEMINI_API_KEY")
    with cloud_client(url, key) as cloud, gemini_encoder(gemini) as encoder:
        async with AsyncMongoClient(mongo, serverSelectionTimeoutMS=5000) as db:
            products = db.get_default_database().recruiter_products
            if config.get("MONGODB_READONLY_URI"):
                async with AsyncMongoClient(config["MONGODB_READONLY_URI"], connect=False) as reader:
                    if reader.get_default_database().name != products.database.name:
                        raise SystemExit("Operator and reader database names differ. No publication attempted.")
            print("Checking Qdrant collection permissions...", flush=True)
            ensure_collection(cloud, WORKSPACE)
            ensure_collection(cloud, RECRUITER)
            print("Seeding synthetic inventory...", flush=True)
            count = await seed(products, corpus.rows)
            print("Publishing missing agreement sections...", flush=True)
            added = publish(cloud, corpus.registry, scope, encoder, collection=RECRUITER)
            print(json.dumps({"inserted_products": count, "indexed_points": added,
                              "verified_points": 40, "embedding_requests": encoder.requests}))


if __name__ == "__main__":
    try:
        asyncio.run(main())
    except Exception:
        raise SystemExit("Publication stopped. Check credentials, database, collection schema and existing records.") from None
