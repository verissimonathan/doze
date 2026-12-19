import test from "node:test";
import assert from "node:assert/strict";
import { publish } from "../server/composio.ts";

test("Instagram exige titularidade antes de publicar", async (t) => {
  process.env.COMPOSIO_API_KEY = "mock";
  const input = {
    userId: "a",
    account: "ca_123",
    instagramId: "123",
    caption: "A #B",
    image: "https://example.org/photo.jpg",
  };
  const writes: RequestInit[] = [];
  t.mock.method(globalThis, "fetch", async (_: string, init: RequestInit) => {
    if (init.method === "GET")
      return Response.json({
        items: [
          {
            id: "ca_123",
            user_id: "a",
            status: "ACTIVE",
            toolkit: { slug: "instagram" },
          },
        ],
      });
    writes.push(init);
    return Response.json({
      successful: true,
      data: { id: String(writes.length) },
    });
  });
  await assert.rejects(publish({ ...input, userId: "b" }), /indisponível/);
  await assert.rejects(publish({ ...input, image: "http://example.org" }));
  assert.equal(writes.length, 0);
  assert.equal(await publish(input), "2");
  assert.equal(
    JSON.parse(String(writes[0].body)).arguments.caption,
    input.caption,
  );
  assert.equal(JSON.parse(String(writes[1].body)).arguments.creation_id, "1");
});
