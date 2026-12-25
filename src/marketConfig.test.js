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
 assert.equal(getLocaleForLanguage("ar"),"ar-MA");
 assert.equal(getLocaleForLanguage("de"),"de-DE");
 assert.equal(getLocaleForLanguage("es"),"es-ES");
 assert.equal(getLocaleForLanguage("it"),"it-IT");
 assert.match(formatCurrency(1200,"EUR","en"),/EUR/);
 assert.match(formatCurrency(1200,"MAD","fr"),/MAD/);
});
test("price sorting groups currencies and rental periods before comparing prices",()=>{
 const rows=[
  {price:50,currency:"EUR",rental_period:"daily"},
  {price:100,currency:"MAD",rental_period:"monthly"},
  {price:20,currency:"EUR",rental_period:"daily"},
  {price:5,currency:"EUR",rental_period:"monthly"}
 ];
 const sorted=[...rows].sort((a,b)=>compareRentalPrices(a,b));
 assert.deepEqual(sorted.map(x=>[x.currency,x.rental_period,x.price]),[
  ["EUR","daily",20],["EUR","daily",50],["EUR","monthly",5],["MAD","monthly",100]
 ]);
 const descending=[...rows].sort((a,b)=>compareRentalPrices(a,b,"desc"));
 assert.deepEqual(descending.slice(0,2).map(x=>x.price),[50,20]);
});
