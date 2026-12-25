import test from "node:test";
import assert from "node:assert/strict";
import { COUNTRY_MARKETS, getCurrencyForCountry, formatCurrency, getLocaleForLanguage } from "./marketConfig.js";

test("market currency defaults match supported international database currencies",()=>{
 assert.equal(getCurrencyForCountry("Morocco"),"MAD");
 assert.equal(getCurrencyForCountry("France"),"EUR");
 assert.equal(getCurrencyForCountry("United States"),"USD");
 assert.equal(getCurrencyForCountry("United Arab Emirates"),"AED");
 assert.equal(getCurrencyForCountry("Côte d’Ivoire"),"XOF");
 assert.ok(COUNTRY_MARKETS.length>=50);
});
test("locale helpers safely format international currencies",()=>{
 assert.equal(getLocaleForLanguage("ar"),"ar-MA");
 assert.match(formatCurrency(1200,"EUR","en"),/EUR/);
 assert.match(formatCurrency(1200,"MAD","fr"),/MAD/);
});
