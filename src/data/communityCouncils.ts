/**
 * Which community council(s) represent each of the City's 50 statistical
 * neighborhoods.
 *
 * Council names are spelled exactly as in the City's live directory
 * (Cincinnati Open Data h68y-9f7w, "Community Council Information"), which
 * the Neighborhood Profiles tab queries for meeting details. Community
 * council boundaries don't always match statistical neighborhoods: where a
 * statistical neighborhood combines two places, both councils are listed.
 *
 * If the City renames a council, its card shows "not found in the City's
 * directory" until the name is updated here.
 */
export const COUNCILS_BY_NEIGHBORHOOD: Record<string, string[]> = {
  avondale: ['Avondale Community Council'],
  bondhill: ['Bond Hill Community Council'],
  california: ['California Community Council'],
  campwashington: ['Camp Washington Community Council'],
  carthage: ['Carthage Civic League'],
  clifton: ['Clifton Town Meeting'],
  collegehill: ['College Hill Forum'],
  columbiatusculum: ['Columbia Tusculum Community Council'],
  corryville: ['Corryville Community Council'],
  cuf: ['CUF Neighborhood Association*'],
  downtown: ['Downtown Residents Council'],
  eastend: ['East End Area Council'],
  eastpricehill: ['East Price Hill Improvement Association'],
  eastwalnuthills: ['East Walnut Hills Assembly'],
  eastwestwood: ['East Westwood Improvement Association'],
  englishwoodsnorthfairmount: ['English Woods Civic Association', 'North Fairmount Community Council'],
  evanston: ['Evanston Community Council'],
  hartwell: ['Hartwell Improvement Association'],
  hydepark: ['Hyde Park Neighborhood Council'],
  kennedyheights: ['Kennedy Heights Community Council'],
  linwood: ['Linwood Community Council'],
  lowerpricehillqueensgate: ['Lower Price Hill Community Council'],
  madisonville: ['Madisonville Community Council'],
  millvale: ['Millvale Residents & Community Council'],
  mtadams: ['Mt. Adams Civic Association'],
  mtairy: ['Mt. Airy Town Council'],
  mtauburn: ['Mt. Auburn Community Council'],
  mtlookout: ['Mt. Lookout Community Council'],
  mtwashington: ['Mt. Washington Community Council'],
  northavondale: ['North Avondale Neighborhood Association'],
  northfairmount: ['North Fairmount Community Council'],
  northside: ['Northside Community Council'],
  oakley: ['Oakley Community Council'],
  overtherhine: ['Over-the-Rhine Community Council'],
  paddockhills: ['Paddock Hills Assembly'],
  pendleton: ['Pendleton Neighborhood Council'],
  pleasantridge: ['Pleasant Ridge Community Council'],
  riverside: ['Riverside Civic & Welfare Club'],
  riversidesedamsville: ['Sedamsville Civic Association', 'Riverside Civic & Welfare Club'],
  rollhill: ['Villages at Roll Hill Community Council'],
  roselawn: ['Roselawn Community Council'],
  saylerpark: ['Sayler Park Village Council'],
  southcumminsville: ['South Cumminsville Community Council'],
  southfairmount: ['South Fairmount Community Council'],
  springgrovevillage: ['Spring Grove Village Community Council'],
  walnuthills: ['Walnut Hills Area Council'],
  westend: ['West End Community Council'],
  westpricehill: ['West Price Hill Community Council'],
  westwood: ['Westwood Civic Association'],
  wintonhills: ['Winton Hills Community Council'],
};
