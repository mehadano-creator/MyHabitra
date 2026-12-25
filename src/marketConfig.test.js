import test from "node:test";
import assert from "node:assert/strict";
import { COUNTRY_MARKETS, getCurrencyForCountry, formatCurrency, getLocaleForLanguage, compareRentalPrices } from "./marketConfig.js";

test("market currency defaults match supported international database currencies",()=>{
 assert.equal(getCurrencyForCountry("Morocco"),"MAD");
 assert.equal(getCurrencyForCountry("France"),"EUR");
 assert.equal(getCurrencyForCountry("United States"),"USD");
 assert.equal(getCurrencyForCountry("United Arab Emirates"),"AED");
 assert.equal(getCurrencyForCountry("Côte d’Ivoire"),"XOF");
 assert.ok(COUNTRY_MARKETS.length>=50);
});
test("locale helpers safely format international currencies",()=>{
 assert.equal(getLocaleForLanguage("ar"),"ar-MA");\n assert.equal(getLocaleForLanguage("de"),"de-DE");\n assert.equal(getLocaleForLanguage("es"),"es-ES");\n assert.equal(getLocaleForLanguage("it"),"it-IT");
 assert.match(formatCurrency(1200,"EUR","en"),/EUR/);
 assert.match(formatCurrency(1200,"MAD","fr"),/MAD/);
});


test("price sorting never compares different currencies or rental periods as equivalent",()=>{\n const rows=[{price:50,currency:"EUR",rental_period:"daily"},{price:100,currency:"MAD",rental_period:"monthly"},{price:20,currency:"EUR",rental_period:"daily"}];\n const sorted=[...rows].sort((a,b)=>compareRentalPrices(a,b));\n assert.equal(sorted[0].currency,"EUR");\n assert.equal(sorted[0].price,20);\n assert.equal(sorted[1].price,50);\n assert.equal(sorted[2].currency,"MAD");\n});\n