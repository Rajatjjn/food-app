export interface LocalityItem {
  locality: string;
  pincode: string;
}

export interface CityData {
  city: string;
  state: string;
  localities: LocalityItem[];
}

export const INDIAN_STATES_AND_UTS: string[] = [
  "Andhra Pradesh",
  "Arunachal Pradesh",
  "Assam",
  "Bihar",
  "Chhattisgarh",
  "Goa",
  "Gujarat",
  "Haryana",
  "Himachal Pradesh",
  "Jharkhand",
  "Karnataka",
  "Kerala",
  "Madhya Pradesh",
  "Maharashtra",
  "Manipur",
  "Meghalaya",
  "Mizoram",
  "Nagaland",
  "Odisha",
  "Punjab",
  "Rajasthan",
  "Sikkim",
  "Tamil Nadu",
  "Telangana",
  "Tripura",
  "Uttar Pradesh",
  "Uttarakhand",
  "West Bengal",
  "Andaman and Nicobar Islands",
  "Chandigarh",
  "Dadra and Nagar Haveli and Daman and Diu",
  "Delhi",
  "Jammu and Kashmir",
  "Ladakh",
  "Lakshadweep",
  "Puducherry",
];

export const INDIA_LOCATIONS_DATABASE: CityData[] = [
  // Maharashtra
  {
    city: "Pune",
    state: "Maharashtra",
    localities: [
      { locality: "Kothrud", pincode: "411038" },
      { locality: "Baner", pincode: "411045" },
      { locality: "Hinjawadi Phase 1", pincode: "411057" },
      { locality: "Viman Nagar", pincode: "411014" },
      { locality: "Kalyani Nagar", pincode: "411006" },
      { locality: "Karve Nagar", pincode: "411052" },
      { locality: "Wakad", pincode: "411057" },
      { locality: "Aundh", pincode: "411007" },
      { locality: "Magarpatta City", pincode: "411028" },
      { locality: "Hadapsar", pincode: "411028" },
      { locality: "Pimple Saudagar", pincode: "411027" },
      { locality: "Bavdhan", pincode: "411021" },
    ],
  },
  {
    city: "Mumbai",
    state: "Maharashtra",
    localities: [
      { locality: "Andheri West", pincode: "400058" },
      { locality: "Andheri East", pincode: "400069" },
      { locality: "Bandra West", pincode: "400050" },
      { locality: "Powai", pincode: "400076" },
      { locality: "Borivali West", pincode: "400092" },
      { locality: "Dadar", pincode: "400014" },
      { locality: "Goregaon East", pincode: "400063" },
      { locality: "Ghatkopar East", pincode: "400077" },
      { locality: "Thane West", pincode: "400601" },
      { locality: "Vashi (Navi Mumbai)", pincode: "400703" },
    ],
  },
  {
    city: "Nagpur",
    state: "Maharashtra",
    localities: [
      { locality: "Dharampeth", pincode: "440010" },
      { locality: "Ramdaspeth", pincode: "440010" },
      { locality: "Sadar", pincode: "440001" },
      { locality: "Pratap Nagar", pincode: "440022" },
    ],
  },

  // Gujarat
  {
    city: "Surat",
    state: "Gujarat",
    localities: [
      { locality: "Adajan", pincode: "395009" },
      { locality: "Vesu", pincode: "395007" },
      { locality: "City Light", pincode: "395007" },
      { locality: "Piplod", pincode: "395007" },
      { locality: "Pal", pincode: "395009" },
      { locality: "Ghod Dod Road", pincode: "395007" },
      { locality: "Althan", pincode: "395017" },
      { locality: "Varachha", pincode: "395006" },
      { locality: "Katargam", pincode: "395004" },
      { locality: "Athwa Lines", pincode: "395001" },
      { locality: "Rander", pincode: "395005" },
      { locality: "Bhatar", pincode: "395017" },
    ],
  },
  {
    city: "Ahmedabad",
    state: "Gujarat",
    localities: [
      { locality: "Navrangpura", pincode: "380009" },
      { locality: "Vastrapur", pincode: "380015" },
      { locality: "Bodakdev", pincode: "380054" },
      { locality: "Satellite", pincode: "380015" },
      { locality: "Prahlad Nagar", pincode: "380015" },
      { locality: "Maninagar", pincode: "380008" },
      { locality: "Bopal", pincode: "380058" },
      { locality: "Thaltej", pincode: "380059" },
    ],
  },
  {
    city: "Vadodara",
    state: "Gujarat",
    localities: [
      { locality: "Alkapuri", pincode: "390007" },
      { locality: "Akota", pincode: "390020" },
      { locality: "Karelibaug", pincode: "390018" },
      { locality: "Manjalpur", pincode: "390011" },
    ],
  },

  // Karnataka
  {
    city: "Bengaluru",
    state: "Karnataka",
    localities: [
      { locality: "Koramangala", pincode: "560034" },
      { locality: "HSR Layout", pincode: "560102" },
      { locality: "Indiranagar", pincode: "560038" },
      { locality: "Whitefield", pincode: "560066" },
      { locality: "BTM Layout", pincode: "560076" },
      { locality: "Jayanagar", pincode: "560011" },
      { locality: "Electronic City", pincode: "560100" },
      { locality: "Bellandur", pincode: "560103" },
      { locality: "Marathahalli", pincode: "560037" },
      { locality: "JP Nagar", pincode: "560078" },
    ],
  },

  // Delhi NCR
  {
    city: "Delhi",
    state: "Delhi",
    localities: [
      { locality: "Connaught Place", pincode: "110001" },
      { locality: "Karol Bagh", pincode: "110005" },
      { locality: "Lajpat Nagar", pincode: "110024" },
      { locality: "Rohini", pincode: "110085" },
      { locality: "Dwarka Sector 10", pincode: "110075" },
      { locality: "Saket", pincode: "110017" },
      { locality: "Hauz Khas", pincode: "110016" },
      { locality: "Mukherjee Nagar", pincode: "110009" },
    ],
  },
  {
    city: "Noida",
    state: "Uttar Pradesh",
    localities: [
      { locality: "Sector 18", pincode: "201301" },
      { locality: "Sector 62", pincode: "201309" },
      { locality: "Sector 137", pincode: "201305" },
      { locality: "Sector 76", pincode: "201301" },
    ],
  },
  {
    city: "Gurgaon",
    state: "Haryana",
    localities: [
      { locality: "DLF Phase 3", pincode: "122002" },
      { locality: "Cyber City", pincode: "122002" },
      { locality: "Sector 56", pincode: "122011" },
      { locality: "Sohna Road", pincode: "122018" },
    ],
  },

  // Rajasthan
  {
    city: "Jaipur",
    state: "Rajasthan",
    localities: [
      { locality: "Malviya Nagar", pincode: "302017" },
      { locality: "Vaishali Nagar", pincode: "302021" },
      { locality: "Mansarovar", pincode: "302020" },
      { locality: "C-Scheme", pincode: "302001" },
      { locality: "Raja Park", pincode: "302004" },
    ],
  },
  {
    city: "Kota",
    state: "Rajasthan",
    localities: [
      { locality: "Talwandi", pincode: "324005" },
      { locality: "Vigyan Nagar", pincode: "324005" },
      { locality: "Indra Vihar", pincode: "324005" },
      { locality: "Kunhari", pincode: "324008" },
    ],
  },

  // Telangana
  {
    city: "Hyderabad",
    state: "Telangana",
    localities: [
      { locality: "Hitec City", pincode: "500081" },
      { locality: "Gachibowli", pincode: "500032" },
      { locality: "Madhapur", pincode: "500081" },
      { locality: "Banjara Hills", pincode: "500034" },
      { locality: "Jubilee Hills", pincode: "500033" },
      { locality: "Kukatpally", pincode: "500072" },
      { locality: "Ameerpet", pincode: "500016" },
    ],
  },

  // Madhya Pradesh
  {
    city: "Indore",
    state: "Madhya Pradesh",
    localities: [
      { locality: "Vijay Nagar", pincode: "452010" },
      { locality: "Old Palasia", pincode: "452001" },
      { locality: "Bhawarkua", pincode: "452001" },
      { locality: "Geeta Bhawan", pincode: "452001" },
    ],
  },

  // Uttar Pradesh
  {
    city: "Lucknow",
    state: "Uttar Pradesh",
    localities: [
      { locality: "Gomti Nagar", pincode: "226010" },
      { locality: "Hazratganj", pincode: "226001" },
      { locality: "Aliganj", pincode: "226024" },
      { locality: "Indira Nagar", pincode: "226016" },
    ],
  },

  // West Bengal
  {
    city: "Kolkata",
    state: "West Bengal",
    localities: [
      { locality: "Salt Lake (Bidhannagar)", pincode: "700091" },
      { locality: "New Town", pincode: "700156" },
      { locality: "Park Street", pincode: "700016" },
      { locality: "Ballygunge", pincode: "700019" },
    ],
  },

  // Tamil Nadu
  {
    city: "Chennai",
    state: "Tamil Nadu",
    localities: [
      { locality: "T. Nagar", pincode: "600017" },
      { locality: "Adyar", pincode: "600020" },
      { locality: "Velachery", pincode: "600042" },
      { locality: "Anna Nagar", pincode: "600040" },
      { locality: "OMR (Thoraipakkam)", pincode: "600097" },
    ],
  },

  // Chandigarh / Punjab
  {
    city: "Chandigarh",
    state: "Chandigarh",
    localities: [
      { locality: "Sector 17", pincode: "160017" },
      { locality: "Sector 35", pincode: "160035" },
      { locality: "Sector 22", pincode: "160022" },
      { locality: "Mohali Sector 70", pincode: "160071" },
    ],
  },
];

export function getAllCities(): string[] {
  return INDIA_LOCATIONS_DATABASE.map((d) => d.city).sort();
}

export function getCitiesByState(state: string): string[] {
  return INDIA_LOCATIONS_DATABASE.filter(
    (d) => d.state.toLowerCase() === state.toLowerCase()
  ).map((d) => d.city);
}

export function getLocalitiesForCity(city: string): LocalityItem[] {
  const found = INDIA_LOCATIONS_DATABASE.find(
    (d) => d.city.toLowerCase() === city.toLowerCase()
  );
  return found ? found.localities : [];
}

export function getStateForCity(city: string): string {
  const found = INDIA_LOCATIONS_DATABASE.find(
    (d) => d.city.toLowerCase() === city.toLowerCase()
  );
  return found ? found.state : "India";
}
