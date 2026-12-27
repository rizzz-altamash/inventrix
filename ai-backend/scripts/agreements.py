"""Review a private catalog and PDFs locally. Publishing requires explicit opt-in."""

import argparse
import asyncio
import os
from pathlib import Path

from bson import ObjectId
from pymongo import AsyncMongoClient

from app.agreements import build, verify_products
from app.retrieval.cloud import cloud_client, publish
from app.retrieval.gemini import gemini_encoder
from app.suppliers.contracts import Catalog


async def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("directory", type=Path)
    parser.add_argument("--publish-reviewed", metavar="REVISION")
    args = parser.parse_args()
    raw = (args.directory / "catalog.json").read_text(encoding="utf8")
    catalog = Catalog.model_validate_json(raw)
    if len(catalog.agreements) > 12 or len(raw.encode()) > 1024 * 1024:
        raise ValueError
    files = []
    for doc in catalog.agreements:
        path = args.directory / f"{doc.document_id}-v{doc.version}.pdf"
        if path.is_symlink() or path.stat().st_size > 2 * 1024 * 1024:
            raise ValueError
        files.append(path.read_bytes())
    bundle = build(catalog.organization_id, raw, files)
    print("Local verification passed", bundle.revision, len(bundle.registry.indexable(bundle.scope)), "chunks")
    if not args.publish_reviewed:
        return
    if args.publish_reviewed != bundle.revision or os.getenv("INVENTRIX_AI_DATA_APPROVED") != "true":
        raise SystemExit("Review the exact snapshot and provider data policy first.")
    async with AsyncMongoClient(os.environ["MONGODB_INGEST_URI"], serverSelectionTimeoutMS=5000) as client:
        db = client.get_default_database()
        org = ObjectId(catalog.organization_id)
        snapshot = dict(_id=org, enabled=True, revision=bundle.revision, catalog=raw, files=files)
        existing = await db.ai_agreements.find_one({"_id": org})
        if existing is not None and existing != snapshot:
            raise SystemExit("Different or disabled workspace snapshot. No replacement performed.")
        await verify_products(db, catalog)
        with cloud_client(os.environ["QDRANT_URL"], os.environ["QDRANT_INGEST_API_KEY"]) as cloud, \
                gemini_encoder(os.environ["GEMINI_API_KEY"]) as encoder:
            publish(cloud, bundle.registry, bundle.scope, encoder, collection=bundle.collection)
        await verify_products(db, catalog)
        if existing is None:
            await db.ai_agreements.insert_one(snapshot)
        elif await db.ai_agreements.find_one({"_id": org}) != snapshot:
            raise SystemExit("Snapshot changed during publication.")
        print("Published verified snapshot")


if __name__ == "__main__":
    try:
        asyncio.run(main())
    except Exception:
        raise SystemExit("Snapshot failed. Check the catalog, PDF format and publication state.") from None
