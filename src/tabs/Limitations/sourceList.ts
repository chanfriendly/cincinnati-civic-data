/**
 * Every source the site uses, for the list on "How this site works".
 * Kept by hand: update a row when its data year, schedule or use changes.
 */

export interface SourceRow {
  source: string;
  /** Pages, by the names in the menu and the topics' short names. */
  usedIn: string;
  years: string;
  updated: string;
  notes?: string;
}

const LIVE = 'As you look';
const MONTHLY = 'Our copy, checked monthly';
const BY_HAND = 'By hand, once a year';

export const SOURCE_ROWS: SourceRow[] = [
  { source: 'Census, American Community Survey', usedIn: 'Neighborhoods, Compare, and the citywide questions that count people, rent or income', years: '2020 to 2024', updated: MONTHLY, notes: 'A survey, so every figure has a margin of error. Census areas are split between neighborhoods by where people live.' },
  { source: 'Census, 2020 count', usedIn: 'Neighborhoods, How long people live', years: 'April 2020', updated: 'Fixed until 2030', notes: 'Population and race.' },
  { source: 'Census survey, income ten years ago', usedIn: 'How long people live', years: '2011 to 2015', updated: 'Fixed', notes: 'Used so that incomes and life expectancy cover the same years.' },
  { source: 'CDC, life expectancy by census tract', usedIn: 'Neighborhoods, How long people live', years: '2010 to 2015', updated: 'Fixed', notes: 'The only years the CDC has published. Five neighborhoods have no figure.' },
  { source: 'Cincinnati Health Department, early deaths', usedIn: 'How long people live', years: '2010 to 2025', updated: BY_HAND, notes: 'Deaths before the mid-70s, from Ohio death records. The last three years aren’t final. Counts under 10 are hidden.' },
  { source: 'CDC PLACES', usedIn: 'Neighborhoods', years: 'Survey answers from 2022 and 2023', updated: MONTHLY, notes: 'Estimates from a model, based on a phone survey.' },
  { source: 'CDC, overdose deaths by county', usedIn: 'Overdose deaths', years: '2019 to March 2026', updated: MONTHLY, notes: 'People who lived in Hamilton County. Figures after 2024 are early counts.' },
  { source: 'Hamilton County Public Health, overdose dashboard', usedIn: 'Overdose deaths', years: 'January to September, 2025 and 2026', updated: BY_HAND, notes: 'Deaths in the county, wherever the person lived.' },
  { source: 'Greater Cincinnati/Northern Kentucky Stroke Study', usedIn: 'Strokes in young adults', years: '1993/94 to 2020', updated: BY_HAND, notes: 'Five counties. Copied from Fisher et al., Neurology, 2026.' },
  { source: 'CDC health survey, Ohio by age', usedIn: 'Strokes in young adults', years: '2025', updated: BY_HAND, notes: 'High blood pressure, as people report it. Statewide.' },
  { source: 'Cradle Cincinnati annual report', usedIn: 'Infant deaths', years: '2010 to 2025', updated: BY_HAND, notes: 'Hamilton County. 2025 may still change.' },
  { source: 'Reported crime', usedIn: 'Address, Neighborhoods, Compare', years: '2020 to now', updated: LIVE, notes: 'The City updates it on Mondays. It moves each point within its block to protect privacy. One report can list more than one kind of crime.' },
  { source: 'Police contact cards', usedIn: 'Stops, Police reform', years: '2009 to now', updated: LIVE, notes: 'The file repeats many people, so we count stops. Many records before 2020 have no reason or outcome.' },
  { source: 'Police use of force', usedIn: 'Use of force, Police reform', years: '2020 to December 2026', updated: BY_HAND, notes: 'From the City’s dashboard. The file you can download has held only 7 records since December 8, 2026.' },
  { source: 'Police use of force before 2020', usedIn: 'Police reform', years: '2000 to 2019', updated: 'Fixed', notes: 'From the court monitor, RAND, the City’s review of the agreement, and police records WVXU reported. Three years are blank. Counts before 2003 are probably too low.' },
  { source: 'Cincinnati police, arrests', usedIn: 'Police reform', years: '2000 to 2016, and 2019', updated: 'Fixed', notes: 'We found no complete count for later years.' },
  { source: 'People killed by Cincinnati police', usedIn: 'Police reform', years: '1995 to September 2026', updated: BY_HAND, notes: 'From the Associated Press, Fatal Encounters, Mapping Police Violence and news reports. The City no longer publishes its own file. Before April 2001 the list has only Black men and boys.' },
  { source: 'Citizen Complaint Authority', usedIn: 'Complaints', years: '2017 to now', updated: LIVE, notes: 'Only complaints whose investigation is closed.' },
  { source: 'Vera Institute, Incarceration Trends', usedIn: 'The jail', years: '2000 to 2024, and by race to 2023', updated: MONTHLY, notes: 'Hamilton County. Some years are estimates.' },
  { source: 'FBI Crime Data Explorer', usedIn: 'Murders', years: '2010 to 2025', updated: MONTHLY, notes: 'Reported by Cincinnati police. A case closed this year can be from an earlier one. Who was killed, and how, is copied by hand.' },
  { source: 'Ohio Attorney General, crime statistics dashboard', usedIn: 'Murders', years: '2000 to 2025', updated: BY_HAND, notes: 'Hamilton County. People arrested and people convicted, counted separately. The State doesn’t link the two.' },
  { source: 'Cincinnati police, reasons for killings', usedIn: 'Murders', years: '2022', updated: BY_HAND, notes: 'As WCPO reported it. We found no newer one.' },
  { source: 'Eviction Lab, Princeton University', usedIn: 'Neighborhoods, Evictions, Where eviction cases come from', years: '2021 to December 2026', updated: BY_HAND, notes: 'Cases filed by census tract, split between neighborhoods by where homes are.' },
  { source: 'Eviction Lab, the 100 buildings with the most cases', usedIn: 'Where eviction cases come from', years: 'October 2025 to September 2026', updated: BY_HAND, notes: 'Hamilton County. We keep how many cases each one had and its neighborhood. We don’t keep addresses or the names of private landlords.' },
  { source: 'Stout, evaluation of the City’s eviction help', usedIn: 'Where eviction cases come from', years: 'Published November 2025', updated: BY_HAND, notes: 'How many landlords and tenants have a lawyer, as WVXU reported it.' },
  { source: 'Mortgage applications (HMDA)', usedIn: 'Every number for a neighborhood', years: '2025', updated: MONTHLY, notes: 'A new year comes out each spring.' },
  { source: 'HUD, subsidized apartments', usedIn: 'Neighborhoods, Compare', years: 'HUD’s current list', updated: MONTHLY, notes: 'Doesn’t count housing vouchers or public housing.' },
  { source: 'HUD, public housing', usedIn: 'Where eviction cases come from', years: 'October 2026', updated: BY_HAND, notes: 'Apartments that belong to the housing authority, and how many are rented.' },
  { source: 'Strategies to End Homelessness', usedIn: 'Homelessness', years: '2013 to 2025', updated: BY_HAND, notes: 'Hamilton County. Everyone in a shelter or met by outreach workers during the year. People outside in 2024 are from the City’s federal plan, and we found no 2025 figure.' },
  { source: 'HUD, homelessness counts, beds and results', usedIn: 'Homelessness', years: '2015 to 2025', updated: BY_HAND, notes: 'Hamilton County. We found no bed count for 2016 or 2018.' },
  { source: 'Building permits', usedIn: 'Every number for a neighborhood, Rising costs, Zoning reform, Tax breaks on houses, Who owns a building', years: '2010 to now', updated: LIVE, notes: 'The City adds the neighborhood to a new permit months late, so our comparisons stop short of today. It repeats some permits. We count each one once.' },
  { source: 'Code enforcement', usedIn: 'Address, Rising costs, Who owns the city’s houses, Who owns a building', years: '1999 to now', updated: LIVE, notes: 'The City’s file repeats some cases word for word. We count each one once. It also leaves two digits out of some house numbers, and we work out which building those are for.' },
  { source: 'Housing unit activity', usedIn: 'Rising costs, Who owns a building', years: 'Recent years', updated: LIVE, notes: 'Lists far fewer permits after mid-2025, so recent figures are probably incomplete.' },
  { source: 'City lot clean-ups', usedIn: 'Address, Neighborhoods, Who owns a building', years: '2015 to now', updated: LIVE, notes: 'Tall grass, litter and dumping. The file lists a case again for every clean-up. We count each case once.' },
  { source: 'Inspections and certificates', usedIn: 'Address, Who owns a building', years: '1990 to now', updated: LIVE, notes: 'Inspections the City ran on a building or gave a certificate for.' },
  { source: 'Tax breaks on homes', usedIn: 'Address, Rising costs, Tax breaks on houses, Who owns a building, Every number for a neighborhood', years: '2012 on', updated: LIVE, notes: 'The City keeps two files, split at October 2023, and the newer one runs months behind. Neither says when a tax break ends. The counts by neighborhood are our copy, made again each month.' },
  { source: 'City dashboard on tax breaks for homes', usedIn: 'Tax breaks on houses', years: '2023 to December 2026', updated: BY_HAND, notes: 'Breaks approved under the 2023 rules. The City updates it sooner than the file you can download.' },
  { source: 'City deals with companies', usedIn: 'Tax breaks and grants, Who owns a building', years: '2012 to 2023', updated: LIVE, notes: 'Nothing the Council approved after 2023 is in the City’s file.' },
  { source: 'Hamilton County Auditor, owners of property', usedIn: 'Tax breaks on houses, Who owns the city’s houses, Who owns a building', years: 'Updated every quarter', updated: LIVE, notes: 'We name companies and organizations, never people. The shares by neighborhood are our copy, counted again each month.' },
  { source: 'Property lists of eight other cities', usedIn: 'Who owns the city’s houses', years: 'December 2026', updated: BY_HAND, notes: 'Detroit, Cleveland, Columbus, Indianapolis, Milwaukee, Philadelphia, Buffalo and Minneapolis. We keep totals, and no names.' },
  { source: 'DealMachine and Scout Data, houses that belong to companies', usedIn: 'Who owns the city’s houses', years: 'September and November 2026', updated: BY_HAND, notes: 'The share for the whole country. Both are data companies that count county records, by rules that differ from ours.' },
  { source: 'Federal Reserve Bank of Cleveland, investors in houses', usedIn: 'Who owns the city’s houses', years: '2018 to 2025', updated: BY_HAND, notes: 'Purchases are for seven large counties together, Hamilton among them. The share investors own is for Hamilton County.' },
  { source: '311 service requests', usedIn: 'Neighborhoods', years: 'Recent years', updated: LIVE },
  { source: 'Fire Department calls', usedIn: 'Neighborhoods, Every number for a neighborhood', years: '2015 to now', updated: LIVE, notes: 'Mostly medical emergencies.' },
  { source: 'Food safety inspections', usedIn: 'Every number for a neighborhood', years: '2009 to now', updated: LIVE },
  { source: 'City resident survey', usedIn: 'Every number for a neighborhood', years: '2025', updated: LIVE, notes: '1,234 residents. The answers can’t be split by neighborhood.' },
  { source: 'Community council list', usedIn: 'Neighborhoods, Your meeting sheet', years: 'Current', updated: LIVE, notes: 'We leave out the officers’ own phone numbers and emails.' },
  { source: 'City Council members', usedIn: 'Neighborhoods, Your meeting sheet', years: 'The 2026 to 2027 term', updated: BY_HAND },
  { source: 'Groups that can help', usedIn: 'Neighborhoods and most citywide questions', years: 'December 2026', updated: BY_HAND, notes: 'Our own list, checked against each group’s website.' },
  { source: 'Water Works, lead pipe replacements', usedIn: 'Lead pipes, Address, Neighborhoods', years: '2018 to now', updated: MONTHLY, notes: 'Only the pipes its program has handled.' },
  { source: 'Water Works, PFAS tests', usedIn: 'Drinking water', years: 'December 2025 to November 2026', updated: BY_HAND, notes: 'Water leaving both treatment plants.' },
  { source: 'Water Works, map of its two plants', usedIn: 'Drinking water', years: '2005', updated: 'Fixed', notes: 'Traced from a printed report, so an edge can be half a mile off.' },
  { source: 'EPA AirToxScreen', usedIn: 'Every number for a neighborhood', years: '2019', updated: 'Fixed', notes: 'Estimates from a model. The EPA has since published 2020.' },
  { source: 'USDA food access', usedIn: 'Neighborhoods, Compare', years: '2019', updated: 'Fixed', notes: 'Misses stores that opened or closed since.' },
  { source: 'Recreation centers', usedIn: 'Neighborhoods, Compare', years: 'Current', updated: MONTHLY, notes: 'From the Cincinnati Recreation Commission’s website.' },
  { source: 'Health centers (HRSA)', usedIn: 'Address, Every number for a neighborhood', years: 'Current', updated: MONTHLY, notes: 'Federally funded clinics that charge by income, and those inside schools.' },
  { source: 'FEMA, National Risk Index', usedIn: 'A climate haven?', years: 'December 2025 edition', updated: MONTHLY, notes: 'What disasters can be expected to cost each county in a year, estimated mostly from past losses. We leave out earthquakes, volcanoes and tsunamis, and divide by residents.' },
  { source: 'Storm Prediction Center, tornado record', usedIn: 'A climate haven?', years: '1951 to 2020', updated: 'Fixed', notes: 'Tornadoes above the weakest rating that came within 50 miles of Cincinnati or Louisville.' },
  { source: 'NOAA, county temperatures and rain', usedIn: 'A climate haven?', years: '1895 to 2025', updated: MONTHLY, notes: 'Hamilton County, put together from many weather stations.' },
  { source: 'Fifth National Climate Assessment', usedIn: 'A climate haven?, Heat and trees', years: 'Published 2023', updated: 'Fixed', notes: 'Hot days and warmer nights to come, from climate models, for when the world is 3.6°F warmer than in the late 1800s. Its chapter on the Midwest is where some of the recommendations come from.' },
  { source: 'Regional Climate Centers, daily high temperatures', usedIn: 'A climate haven?', years: '1948 to 2025', updated: MONTHLY, notes: 'Days at 95°F or hotter at Cincinnati’s two airports and Buffalo’s. Our main one is in Kentucky.' },
  { source: 'What experts recommend: CDC, National Institute of Standards and Technology, National Academies, American Society of Civil Engineers, State of Ohio, Green Cincinnati Plan', usedIn: 'A climate haven?', years: '2014 to 2025', updated: BY_HAND, notes: 'We checked how far Cincinnati had gotten on each one in December 2026.' },
  { source: 'Census, yearly population estimates', usedIn: 'A climate haven?', years: '2020 to 2025', updated: MONTHLY, notes: 'Hamilton County. A new year each March also changes the years before it.' },
  { source: 'Heat Watch Cincinnati', usedIn: 'Heat and trees, A climate haven?', years: 'August 10, 2020', updated: 'Fixed', notes: 'Measured from cars. A model filled in the streets between, partly from pictures of trees.' },
  { source: 'Census, American Housing Survey', usedIn: 'Heat and trees', years: '2023', updated: 'By hand, when it’s repeated', notes: 'How homes are cooled, and how many got too hot. It covers the metro area and can’t be split by neighborhood. Cincinnati is surveyed about every four years.' },
  { source: 'City of Cincinnati, ambulance calls for heat', usedIn: 'Heat and trees', years: '2015 to 2026', updated: MONTHLY, notes: 'From the City’s Fire Incidents file. Shows where the ambulance went, not where the person lives. A new summer is added each October.' },
  { source: 'U.S. Energy Information Administration, home energy survey', usedIn: 'Heat and trees', years: '2024', updated: 'By hand, when it’s repeated', notes: 'The whole country. How many households couldn’t afford to fix a broken air conditioner.' },
  { source: 'Cincinnati Park Board, tree survey', usedIn: 'Heat and trees, A climate haven?', years: '2011 and 2020', updated: 'Fixed', notes: 'Counts North Avondale and Paddock Hills together.' },
  { source: 'U.S. Forest Service, tree cover by satellite', usedIn: 'Heat and trees, A climate haven?', years: '2020', updated: 'Fixed', notes: 'Only for where to draw the trees on the map. How many there are comes from the Park Board.' },
  { source: 'Metropolitan Sewer District, sewer backups', usedIn: 'Flooded basements, A climate haven?', years: 'Two storms, in 2016 and 2026, and calls by year since 2004', updated: BY_HAND, notes: 'From its reports to a federal court. We keep totals for each neighborhood, and no addresses.' },
  { source: 'OpenStreetMap', usedIn: 'Address, How long people live, and the street maps', years: 'Current', updated: MONTHLY, notes: 'Hospitals, pharmacies, clinics and dentists. Volunteers draw it, so some are missing.' },
  { source: 'Metro bus schedule', usedIn: 'Address, Neighborhoods, Compare, Disability', years: 'December 2026 to March 2027', updated: MONTHLY },
  { source: 'Federal Transit Administration', usedIn: 'Metro buses', years: '2002 to 2025', updated: MONTHLY, notes: 'Metro buses, and the streetcar since 2017. Leaves out Access rides.' },
  { source: 'County maps (CAGIS)', usedIn: 'Address, Neighborhoods, Compare', years: 'Current', updated: LIVE, notes: 'Zoning, parks, schools and voting precincts.' },
  { source: 'FEMA flood maps', usedIn: 'Address, Neighborhoods, Compare', years: 'Current', updated: LIVE },
  { source: 'Cincinnati zoning code', usedIn: 'Address, Zoning reform', years: 'December 2026', updated: BY_HAND, notes: 'What each zone allows, in our words, with a link to its chapter.' },
  { source: 'Mapbox', usedIn: 'Address, Who owns a building', years: 'Now', updated: LIVE, notes: 'Turns the address you type into a place on the map.' },
  { source: 'Ohio traffic (OHGO)', usedIn: 'Address', years: 'Now', updated: LIVE, notes: 'Interstates and state routes only.' },
  { source: 'City income tax rates', usedIn: 'Taxes', years: '2020 to now', updated: BY_HAND, notes: 'We found no original document for changes before 2020.' },
  { source: 'City expenses and revenue', usedIn: 'Taxes', years: 'Fiscal years 2015 to 2026', updated: MONTHLY, notes: 'What the City paid out, which can differ from its budget. Finished fiscal years only.' },
  { source: 'Bureau of Labor Statistics, Consumer Price Index', usedIn: 'Taxes', years: '2012 to 2024', updated: MONTHLY, notes: 'Used to compare incomes from different years.' },
  { source: 'ITEP, Who Pays?', usedIn: 'Taxes', years: '2024 edition', updated: 'Every few years', notes: 'A model of what people across Ohio pay in state and local taxes.' },
];
