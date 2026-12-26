"""An owned test server that shuts down the model when its parent closes stdin."""

import asyncio
import sys
from contextlib import ExitStack

import uvicorn

from app.chat import create_chat
from tests.chat_fixtures import sample_cloud


async def main(stack):
    stack.enter_context(sample_cloud())
    app = create_chat()
    server = uvicorn.Server(uvicorn.Config(app, host="127.0.0.1", port=0, access_log=False))

    async def stop():
        await asyncio.to_thread(sys.stdin.readline)
        server.should_exit = True

    await asyncio.gather(server.serve(), stop())


if __name__ == "__main__":
    with ExitStack() as stack:
        asyncio.run(main(stack))
