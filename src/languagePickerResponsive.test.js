import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync(new URL("./App.jsx", import.meta.url), "utf8");
const css = readFileSync(new URL("./App.css", import.meta.url), "utf8");

test("LocaHome header keeps a compact language control on desktop and mobile", () => {
  assert.match(app, /className="language-button"/);
  assert.match(app, /<option value="fr">FR<\/option>/);\n  assert.match(app, /<option value="en">EN<\/option>/);\n  assert.match(app, /<option value="ar">AR<\/option>/);\n  assert.match(app, /document\.documentElement\.dir/);
  assert.match(css, /\.language-button/);
});

test("the header and main content have responsive layouts", () => {
  assert.match(css, /@media/);
  assert.match(css, /\.site-header/);
  assert.match(css, /\.header-actions/);
});
