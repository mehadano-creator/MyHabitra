import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const marketplace = readFileSync(new URL("./HotelMarketplace.jsx", import.meta.url), "utf8");

test("hotel review realtime handler is registered before subscribing", () => {
  const marker = marketplace.indexOf("locahome-public-hotel-reviews-");
  const start = marketplace.lastIndexOf("const channel = supabase.channel(", marker);
  assert.notEqual(start, -1, "hotel review channel should use a unique topic");
  const end = marketplace.indexOf("\n  }, [supabase]);", start);
  assert.notEqual(end, -1, "hotel review realtime effect should be present");
  const effect = marketplace.slice(start, end);

  assert.match(effect, /supabase\.channel\([\s\S]*Date\.now\(\)/);
  assert.match(effect, /channel\.on\(["']postgres_changes["']/);
  assert.match(effect, /channel\.subscribe\(\)/);
  assert.ok(
    effect.indexOf("channel.on(") < effect.indexOf("channel.subscribe()"),
    "postgres_changes callbacks must be attached before subscribe()"
  );
  assert.match(effect, /supabase\.removeChannel\(channel\)/);
});
