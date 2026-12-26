const neighborhoods = {
  "Casablanca": [
    "Maarif",
    "Gauthier",
    "Anfa",
    "Aïn Diab",
    "Bourgogne",
    "Racine",
    "Palmier",
    "Sidi Maârouf",
    "Californie",
    "Oasis",
    "Hay Hassani",
    "Derb Sultan",
    "Habous",
    "Aïn Sebaâ",
    "Sidi Bernoussi",
    "Sbata",
    "Ben M'Sick",
    "Hay Mohammadi",
    "Salmia",
    "Beauséjour"
  ],
  "Rabat": [
    "Agdal",
    "Hay Riad",
    "Souissi",
    "Hassan",
    "L'Océan",
    "Médina",
    "Aviation",
    "Yacoub El Mansour",
    "Takaddoum",
    "Youssoufia",
    "Akkari",
    "Diour Jamaâ",
    "Les Orangers",
    "Hay Nahda",
    "Hay Fath"
  ],
  "Salé": [
    "Tabriquet",
    " Bettana",
    "Hay Salam",
    "Said Hajji",
    "Laayayda",
    "Kariat Oulad Moussa",
    "Sidi Moussa",
    "Médina",
    "Hssaine",
    "Sala Al Jadida"
  ],
  "Fès": [
    "Ville Nouvelle",
    "Narjiss",
    "Saïss",
    "Atlas",
    "Zouagha",
    "Bensouda",
    "Mont Fleuri",
    "Oued Fès",
    "Route Imouzzer",
    "Médina",
    "Bab Ftouh",
    "Ziat",
    "Jnane",
    "Aïn Kadous"
  ],
  "Marrakech": [
    "Guéliz",
    "Hivernage",
    "Médina",
    "Mellah",
    "Mhamid",
    "Daoudiate",
    "Sidi Youssef Ben Ali",
    "Massira",
    "Targa",
    "Agdal",
    "Route de Casablanca",
    "Semlalia",
    "Amerchich",
    "Izdihar"
  ],
  "Tanger": [
    "Centre-ville",
    "Malabata",
    "Iberia",
    "Marshan",
    "Médina",
    "Bni Makada",
    "Mghogha",
    "Mesnana",
    "Val Fleuri",
    "Dradeb",
    "Boulevard Moulay Ismail",
    "Tanja Balia",
    "Achakar"
  ],
  "Agadir": [
    "Talborjt",
    "Founty",
    "Sonaba",
    "Haut Founty",
    "Dakhla",
    "Bensergao",
    "Tilila",
    "Hay Mohammadi",
    "Anza",
    "Tikiouine",
    "Cité Suisse",
    "Centre-ville"
  ],
  "Meknès": [
    "Hamria (Ville Nouvelle)",
    "Médina",
    "Marjane",
    "Toulal",
    "Wislane",
    "Bassatine",
    "Sidi Baba",
    "Zitoune",
    "Borj Moulay Omar",
    "Riad",
    "Bab Berdaine",
    "Mellah",
    "Bni Mhamed",
    "Al Mansour"
  ],
  "Oujda": [
    "Centre-ville",
    "Lazaret",
    "Hay Al Qods",
    "Al Hikma",
    "Sidi Yahya",
    "Hay Salam",
    "Hay Al Andalous",
    "Village Toba",
    "Médina",
    "Technopole"
  ],
  "Kenitra": [
    "Maamora",
    "Bir Rami",
    "Saknia",
    "Mimosas",
    "Centre-ville",
    "Ouled Oujih",
    "Ismailia",
    "Val Fleury",
    "Alliance"
  ],
  "Tétouan": [
    "Ensanche",
    "Médina",
    "Saniat Rmel",
    "Touilaa",
    "Taboula",
    "Kouilma",
    "Mhannech",
    "Wilaya",
    "Boussafou"
  ],
  "El Jadida": [
    "Centre-ville",
    "Hay Salam",
    "Plateau",
    "Matar",
    "Sidi Bouzid",
    "Médina",
    "Hay Essalam",
    "Najmat Al Janoub"
  ],
  "Safi": [
    "Médina",
    "Plateau",
    "Kawki",
    "Anas",
    "Hay Salam",
    "Sidi Bouzid",
    "Route de Marrakech"
  ],
  "Béni Mellal": [
    "Centre-ville",
    "Oulad Hamdane",
    "Aït Tislit",
    "Hay Salam",
    "Riad Salam",
    "Mghila",
    "Kasbah Tadla Road"
  ],
  "Khouribga": [
    "Centre-ville",
    "Al Qods",
    "Al Massira",
    "Hay Salam",
    "Lahraouiyine",
    "Sidi Abdellah"
  ],
  "Settat": [
    "Centre-ville",
    "Hay Salam",
    "Al Qods",
    "Mabrouka",
    "Lalla Aïcha",
    "Route de Casablanca"
  ],
  "Nador": [
    "Centre-ville",
    "Hay Al Matar",
    "Bouarg",
    "Ihddaden",
    "Taouima",
    "Arekmane",
    "Médina"
  ],
  "Larache": [
    "Médina",
    "Centre-ville",
    "Maghreb Jadid",
    "Al Wafae",
    "Hay Jadid",
    "La Chabola"
  ],
  "Essaouira": [
    "Médina",
    "Borj",
    "Argana",
    "Azlef",
    "Lahrarta",
    "Sidi Kaouki",
    "El Ghazoua"
  ],
  "Errachidia": [
    "Centre-ville",
    "Al Qods",
    "Moulay Ali Cherif",
    "Hay Al Amal",
    "Targa"
  ],
  "Taroudant": [
    "Médina",
    "Zouine",
    "Hay Mohammadi",
    "Sidi Belkass",
    "Centre-ville"
  ],
  "Taza": [
    "Médina",
    "Al Qods",
    "Massira",
    "Wifaq",
    "Centre-ville"
  ],
  "Guelmim": [
    "Centre-ville",
    "Hay Al Qods",
    "Al Wahda",
    "Hay Mohammadi"
  ],
  "Laâyoune": [
    "Centre-ville",
    "Al Wahda",
    "25 Mars",
    "Al Matar",
    "Al Qods",
    "Hay Hassan"
  ],
  "Dakhla": [
    "Centre-ville",
    "Al Wakala",
    "Hay Al Amal",
    "Hay Al Qods"
  ],
  "Chefchaouen": [
    "Médina",
    "Aïn Haouzi",
    "Al Onsar",
    "Bab Souk",
    "Hay Al Wahda"
  ],
  "Al Hoceima": [
    "Centre-ville",
    "Mirador",
    "Sfiha",
    "Boukidarn",
    "Ajdir",
    "Cala Bonita"
  ],
  "Mohammedia": [
    "Centre-ville",
    "Parc",
    "Mannesmann",
    "Rachidia",
    "Wafa",
    "Alia",
    "Monica",
    "Sablettes",
    "Hay Hassani",
    "El Falah"
  ],
  "Temara": [
    "Wifaq",
    "Massira",
    "Guich Oudaya",
    "Harhoura",
    "Skikina",
    "Andalous",
    "Hay Nahda",
    "Aïn Atiq"
  ],
  "Berrechid": [
    "Centre-ville",
    "Hay Qods",
    "Al Massira",
    "Hay Salam",
    "Zone résidentielle"
  ],
  "Khémisset": [
    "Centre-ville",
    "Hay Salam",
    "Al Qods",
    "Wifaq"
  ],
  "Azrou": [
    "Centre-ville",
    "Médina",
    "Hay Salam",
    "Tadart"
  ],
  "Ifrane": [
    "Centre-ville",
    "Hay Atlas",
    "Résidence universitaire",
    "Timdiqine"
  ],
  "Midelt": [
    "Centre-ville",
    "Hay Al Amal",
    "Al Qods"
  ],
  "Taourirt": [
    "Centre-ville",
    "Hay Salam",
    "Al Wahda"
  ],
  "Fquih Ben Salah": [
    "Centre-ville",
    "Hay Salam",
    "Al Massira"
  ],
  "Sidi Kacem": [
    "Centre-ville",
    "Hay Salam",
    "Al Wahda"
  ],
  "Sidi Slimane": [
    "Centre-ville",
    "Hay Salam",
    "Al Qods"
  ],
  "Youssoufia": [
    "Centre-ville",
    "Hay Salam",
    "Al Qods"
  ],
  "Tiznit": [
    "Médina",
    "Centre-ville",
    "Hay Al Massira",
    "Hay Salam"
  ],
  "Tan-Tan": [
    "Centre-ville",
    "Hay Al Wahda",
    "Al Qods"
  ]
};
const cityAliases = {
  "Casablanca": [
    "الدار البيضاء",
    "كازابلانكا"
  ],
  "Rabat": [
    "الرباط"
  ],
  "Salé": [
    "سلا"
  ],
  "Fès": [
    "فاس"
  ],
  "Marrakech": [
    "مراكش"
  ],
  "Tanger": [
    "طنجة"
  ],
  "Agadir": [
    "أكادير"
  ],
  "Meknès": [
    "مكناس"
  ],
  "Oujda": [
    "وجدة"
  ],
  "Kenitra": [
    "القنيطرة"
  ],
  "Tétouan": [
    "تطوان"
  ],
  "El Jadida": [
    "الجديدة"
  ],
  "Safi": [
    "آسفي"
  ],
  "Béni Mellal": [
    "بني ملال"
  ],
  "Khouribga": [
    "خريبكة"
  ],
  "Settat": [
    "سطات"
  ],
  "Nador": [
    "الناظور"
  ],
  "Larache": [
    "العرائش"
  ],
  "Essaouira": [
    "الصويرة"
  ],
  "Errachidia": [
    "الرشيدية"
  ],
  "Taroudant": [
    "تارودانت"
  ],
  "Taza": [
    "تازة"
  ],
  "Guelmim": [
    "كلميم"
  ],
  "Laâyoune": [
    "العيون"
  ],
  "Dakhla": [
    "الداخلة"
  ],
  "Chefchaouen": [
    "شفشاون"
  ],
  "Al Hoceima": [
    "الحسيمة"
  ],
  "Mohammedia": [
    "المحمدية"
  ],
  "Temara": [
    "تمارة"
  ],
  "Berrechid": [
    "برشيد"
  ],
  "Khémisset": [
    "الخميسات"
  ],
  "Azrou": [
    "أزرو"
  ],
  "Ifrane": [
    "إفران"
  ],
  "Midelt": [
    "ميدلت"
  ],
  "Taourirt": [
    "تاوريرت"
  ],
  "Fquih Ben Salah": [
    "الفقيه بن صالح"
  ],
  "Sidi Kacem": [
    "سيدي قاسم"
  ],
  "Sidi Slimane": [
    "سيدي سليمان"
  ],
  "Youssoufia": [
    "اليوسفية"
  ],
  "Tiznit": [
    "تيزنيت"
  ],
  "Tan-Tan": [
    "طانطان"
  ]
};
const normalize = (value) => String(value || "").normalize("NFD").replace(/[\\u0300-\\u036f]/g,"").toLowerCase().replace(/[’']/g," ").replace(/[^\\p{L}\\p{N}]+/gu," ").trim();
export function getMoroccanNeighborhoods(city) {
  const key = normalize(city);
  if (!key) return null;
  for (const [name, areas] of Object.entries(neighborhoods)) {
    if (normalize(name) === key || (cityAliases[name] || []).some(alias => normalize(alias) === key)) return areas.map(area => area.trim());
  }
  return null;
}
export function getMoroccanCityNames() { return Object.keys(neighborhoods); }
