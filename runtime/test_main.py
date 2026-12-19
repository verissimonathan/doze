import unittest
import tempfile
import os
from pathlib import Path
from unittest.mock import patch
import httpx
from fastapi.testclient import TestClient
from main import app


class TestRuntime(unittest.TestCase):
    def setUp(self):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.db = Path(directory.name) / "db"
        env = patch.dict(os.environ, RUNTIME_TOKEN="test", RUNTIME_DB=str(self.db))
        env.start()
        self.addCleanup(env.stop)
        self.client = TestClient(app, headers={"Authorization": "Bearer test"})
        self.run_data = dict(id="1", kind="review", instructions="", context={}, provider="local")

    def test_review(self):
        post = self.client.post
        self.assertEqual(TestClient(app).post("/runs", json=self.run_data).status_code, 401)
        draft = post("/runs", json=self.run_data).json()
        self.assertIn("Sem nota", draft["text"])
        self.assertEqual(draft["status"], "waiting")
        self.assertEqual(post("/runs", json=self.run_data).json(), draft)
        self.assertEqual(post("/runs", json=dict(self.run_data, instructions="x")).status_code, 409)
        for _ in range(2):
            result = post("/runs/1/decision", json={"decision": "approve"})
            self.assertEqual(result.json(), dict(draft, status="approved"))
        self.assertEqual(post("/runs/1/decision", json={"decision": "reject"}).status_code, 409)

    def test_remote(self):
        for provider in ("openai", "anthropic"):
            data = dict(self.run_data, id=provider, kind="editorial", provider=provider, apiKey="secret-example")
            reply = httpx.Response(200, request=httpx.Request("POST", "https://example.org"), json={
                "choices": [{"message": {"content": "Post"}}], "content": [{"text": "Post"}],
                "usage": {"total_tokens": 9, "input_tokens": 6, "output_tokens": 3}})
            with patch("main.httpx.post", return_value=reply) as mock:
                for _ in range(2):
                    self.assertEqual(self.client.post("/runs", json=data).json()["usage"]["tokens"], 9)
                mock.assert_called_once()
            self.assertNotIn(b"secret-example", self.db.read_bytes())
            result = self.client.post(f"/runs/{provider}/decision", json={"decision": "reject"})
            self.assertEqual(result.json()["status"], "rejected")

    def test_budget(self):
        with patch("main.httpx.post") as mock:
            data = dict(self.run_data, provider="openai",apiKey="secret-example",budget=0.00001)
            self.assertEqual(self.client.post("/runs",json=data).status_code,402)
            mock.assert_not_called()

    def test_roles(self):
        for kind in ["architect","planner","coach","research"]:
            data=dict(self.run_data,id=kind,kind=kind)
            self.assertEqual(self.client.post("/runs",json=data).json()["status"],"waiting")
