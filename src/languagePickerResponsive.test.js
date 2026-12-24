import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("./App.css", import.meta.url), "utf8");
const app = readFileSync(new URL("./App.jsx", import.meta.url), "utf8");

test("desktop/tablet language picker stays compact and readable", () => {
  assert.match(app, /className="language-picker language-picker-nav"/);
  assert.match(css, /@media \(min-width: 601px\) and \(max-width: 1000px\)/);
  assert.match(css, /\.app \.navbar \.nav-actions \.language-picker-nav\s*\{[^}]*width:\s*164px\s*!important/s);
  assert.match(css, /\.app \.navbar \.nav-actions \.language-picker-nav \.language-select\s*\{[^}]*color:\s*#fff\s*!important/s);
  assert.match(css, /\.app \.navbar \.nav-actions \.language-picker-nav \.language-select option\s*\{[^}]*color:\s*#101d2c\s*!important/s);
});
