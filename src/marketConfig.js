export const COUNTRY_MARKETS = [
  ["Morocco","MAD"],["France","EUR"],["Spain","EUR"],["Germany","EUR"],["Italy","EUR"],["Portugal","EUR"],["Netherlands","EUR"],["Belgium","EUR"],["Austria","EUR"],["Ireland","EUR"],["Greece","EUR"],["Finland","EUR"],["Luxembourg","EUR"],
  ["United States","USD"],["United Kingdom","GBP"],["Canada","CAD"],["Australia","AUD"],["New Zealand","NZD"],["Switzerland","CHF"],["Japan","JPY"],["China","CNY"],["India","INR"],
  ["United Arab Emirates","AED"],["Saudi Arabia","SAR"],["Qatar","QAR"],["Kuwait","KWD"],["Bahrain","BHD"],["Oman","OMR"],["Egypt","EGP"],["South Africa","ZAR"],["Nigeria","NGN"],["Kenya","KES"],["Ghana","GHS"],["Senegal","XOF"],["Côte d’Ivoire","XOF"],["Cameroon","XAF"],["Tunisia","TND"],["Algeria","DZD"],["Turkey","TRY"],
  ["Singapore","SGD"],["Malaysia","MYR"],["Thailand","THB"],["Indonesia","IDR"],["Philippines","PHP"],["Vietnam","VND"],["Mexico","MXN"],["Brazil","BRL"],["Argentina","ARS"],["Chile","CLP"],["Colombia","COP"],["Peru","PEN"],
  ["Poland","PLN"],["Sweden","SEK"],["Norway","NOK"],["Denmark","DKK"],["Czechia","CZK"],["Hungary","HUF"],["Romania","RON"],["Ukraine","UAH"],["Israel","ILS"],["Pakistan","PKR"],["Bangladesh","BDT"],["Nepal","NPR"],["Iraq","IQD"],["Jordan","JOD"],["Hong Kong","HKD"],["South Korea","KRW"],["Taiwan","TWD"],["Tanzania","TZS"],["Uganda","UGX"]
].map(([country,currency])=>({country,currency}));

const normalized = (value) => String(value || "").normalize("NFD").replace(/[\u0300-\u036f]/g,"").trim().toLocaleLowerCase();
const currencyByCountry = new Map(COUNTRY_MARKETS.map(({country,currency})=>[normalized(country),currency]));
const aliases = new Map([["maroc","MAD"],["royaume-uni","GBP"],["etats-unis","USD"],["états-unis","USD"],["emirats arabes unis","AED"],["émirats arabes unis","AED"],["cote d'ivoire","XOF"]].map(([country,currency])=>[normalized(country),currency]));

export function getCurrencyForCountry(country) {
  const key=normalized(country);
  return currencyByCountry.get(key)||aliases.get(key)||"MAD";
}

export function getLocaleForLanguage(language) {
  return ({fr:"fr-FR",en:"en-US",ar:"ar-MA",de:"de-DE",es:"es-ES",it:"it-IT"})[language]||"fr-FR";
}

export function compareRentalPrices(a,b,direction="asc") {
  const groupA=[a.currency||"MAD",a.rental_period||"monthly"].join("|");
  const groupB=[b.currency||"MAD",b.rental_period||"monthly"].join("|");
  const groupOrder=groupA.localeCompare(groupB);
  if(groupOrder!==0)return groupOrder;
  const priceOrder=Number(a.price||0)-Number(b.price||0);
  return direction==="desc"?-priceOrder:priceOrder;
}

export function formatCurrency(amount,currency="MAD",language="fr") {
  try {
    return new Intl.NumberFormat(getLocaleForLanguage(language),{
      style:"currency",currency, currencyDisplay:"code", maximumFractionDigits:2
    }).format(Number(amount||0));
  } catch {
    return new Intl.NumberFormat(getLocaleForLanguage(language),{maximumFractionDigits:2}).format(Number(amount||0))+" "+currency;
  }
}
