"""Offline contract, evidence selection and disconnect checks for /api/paper_chat."""
import asyncio
import json
import os
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import httpx

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "backend"))
with tempfile.TemporaryDirectory() as data, patch.dict(os.environ, FOLIO_DATA_DIR=data):
    import main
    import paper_chat
    import translator

PAGES = [{"blocks": [{"id": 0, "text": "Test title"}]},
         {"blocks": [{"id": 16, "text": "F = ma", "math": True, "skip": True}]}]
REQUEST = dict(hash="b" * 64, page=2, question="这里如何理解？", settings={"api_key": "example"},
               selection={"page": 2, "text": "F = ma"})
AsyncClient = httpx.AsyncClient


def provider(handler):
    return patch.object(httpx, "AsyncClient", return_value=AsyncClient(transport=httpx.MockTransport(handler)))


class Stream(httpx.AsyncByteStream):
    def __init__(self):
        self.closed = False
        self.finish = asyncio.Event()

    async def __aiter__(self):
        yield b': ping\n\ndata: {"choices":[{"delta":{"reasoning_content":"hidden"}}]}\n\n'
        data = 'data: {"choices":[{"delta":{"content":"力"}}]}\n\n'.encode()
        yield data[:-6]
        yield data[-6:]
        await self.finish.wait()
        yield b'data: {"choices":[{"delta":{"content":" [2:16]"}}]}\n\ndata: [DONE]\n\n'

    async def aclose(self):
        self.closed = True


class ChatTests(unittest.IsolatedAsyncioTestCase):
    async def test_stream(self):
        stream = Stream()
        requests = []

        def respond(request):
            requests.append(request)
            return httpx.Response(200, stream=stream)

        turns = [{"role": "assistant" if i % 2 else "user", "content": str(i)} for i in range(10)]
        with provider(respond):
            req = paper_chat.PaperChatReq(**REQUEST, history=turns)
            events = paper_chat.stream_answer(req, PAGES)
            first = await asyncio.wait_for(anext(events), 2)
            self.assertEqual(json.loads(first), {"type": "delta", "text": "力"})
            self.assertTrue(first.endswith("\n"))
            self.assertFalse(stream.closed)
            stream.finish.set()
            self.assertEqual([json.loads(e) async for e in events],
                             [{"type": "delta", "text": " [2:16]"}, {"type": "done", "sampled": False}])
        self.assertTrue(stream.closed)
        body = json.loads(requests[0].content)
        self.assertTrue(body["stream"])
        self.assertNotIn("response_format", body)
        self.assertNotIn("example", str(body))
        self.assertEqual(body["messages"][1:-1], turns[-8:])
        self.assertIn('"[2:16]":"F = ma"', body["messages"][-1]["content"])
        self.assertIn("选区", body["messages"][-1]["content"])

    async def test_disconnect_cancels_upstream(self):
        stream = Stream()
        started = asyncio.Event()
        packet = json.dumps(REQUEST).encode()
        sent = False

        async def receive():
            nonlocal sent
            if not sent:
                sent = True
                return {"type": "http.request", "body": packet}
            await started.wait()
            return {"type": "http.disconnect"}

        async def send(message):
            if message.get("body"):
                self.assertEqual(json.loads(message["body"])["type"], "delta")
                started.set()

        scope = {"type": "http", "asgi": {"version": "3.0", "spec_version": "2.3"},
                 "method": "POST", "path": "/api/paper_chat", "query_string": b"",
                 "headers": [(b"content-type", b"application/json")]}
        with provider(lambda _: httpx.Response(200, stream=stream)), patch.object(main, "_load_pages", return_value=PAGES):
            await asyncio.wait_for(main.app(scope, receive, send), 3)
        self.assertTrue(started.is_set())
        self.assertTrue(stream.closed)

    async def test_errors_are_safe_and_terminal(self):
        req = paper_chat.PaperChatReq(**REQUEST)
        for reply in [httpx.Response(401, text="private"), httpx.Response(200, text="data: private"),
                      httpx.Response(200, text="data: [DONE]"),
                      httpx.Response(200, text='data: {"choices":[{"delta":{"content":"test"}}]}')]:
            with provider(lambda _: reply):
                events = [json.loads(e) async for e in paper_chat.stream_answer(req, PAGES)]
            self.assertEqual(events[-1]["type"], "error")
            self.assertNotIn("private", str(events))
            self.assertNotIn("done", str(events))

    async def test_endpoint_guards(self):
        async with AsyncClient(transport=httpx.ASGITransport(app=main.app), base_url="http://test") as client:
            with patch.object(main, "_load_pages", return_value=PAGES) as load:
                for change in [{"hash": "../bad"}, {"question": " "}, {"page": 0}, {"settings": {}}]:
                    response = await client.post("/api/paper_chat", json={**REQUEST, **change})
                    self.assertEqual(response.headers["cache-control"], "no-store")
                    self.assertIn("application/x-ndjson", response.headers["content-type"])
                    self.assertEqual(response.json()["type"], "error")
                self.assertEqual(load.call_count, 3)

    def test_long_paper(self):
        pages = [{"blocks": [{"id": 0, "text": "text" * 1000}]} for _ in range(200)]
        req = paper_chat.PaperChatReq(**{**REQUEST, "page": 180, "question": "解释第 144 页",
                                        "selection": {"page": 197, "text": "text"}})
        source, sampled = paper_chat._pack_sources(pages, req)
        self.assertTrue(sampled)
        self.assertLessEqual(len(source), paper_chat.SOURCE_LIMIT)
        self.assertLessEqual({"[180:0]", "[144:0]", "[197:0]"}, set(json.loads(source)))

    async def test_shared_provider_keeps_translation_json_mode(self):
        reply = httpx.Response(200, json={"choices": [{"message": {"content": "{}"}}]})

        def respond(request):
            body = json.loads(request.content)
            self.assertEqual(body["response_format"], {"type": "json_object"})
            self.assertFalse(body["stream"])
            return reply

        async with AsyncClient(transport=httpx.MockTransport(respond)) as client:
            self.assertEqual(await translator.chat_completion(client, REQUEST["settings"], "s", "u", max_tokens=12), "{}")
