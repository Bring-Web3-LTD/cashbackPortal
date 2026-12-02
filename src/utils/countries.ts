// The countries a user can declare as their country of residence, and how a
// country is written in the Go Shopping popup.
//
// Flags are the circle-flags set (MIT), taken from the npm package and emitted
// into the build as files: the privacy rules allow no request to a third-party
// host. `no-inline` keeps each flag a file of its own instead of a data URI in
// the script, so this module only carries their URLs and the browser fetches
// just the flags that are on screen.
//
// The pattern has to be a literal, so it names every code of ALPHA3 below (keep
// the two in step): the package also ships two-letter files that are no ISO
// country, and a plain `??.svg` would put those in the build too. A code that
// is missing here simply drops out of the list.
const flagUrls = import.meta.glob<string>(
    '/node_modules/circle-flags/flags/{ad,ae,af,ag,ai,al,am,ao,aq,ar,as,at,au,aw,ax,az,ba,bb,bd,be,bf,bg,bh,bi,bj,bl,bm,bn,bo,bq,br,bs,bt,bv,bw,by,bz,ca,cc,cd,cf,cg,ch,ci,ck,cl,cm,cn,co,cr,cu,cv,cw,cx,cy,cz,de,dj,dk,dm,do,dz,ec,ee,eg,eh,er,es,et,fi,fj,fk,fm,fo,fr,ga,gb,gd,ge,gf,gg,gh,gi,gl,gm,gn,gp,gq,gr,gs,gt,gu,gw,gy,hk,hm,hn,hr,ht,hu,id,ie,il,im,in,io,iq,ir,is,it,je,jm,jo,jp,ke,kg,kh,ki,km,kn,kp,kr,kw,ky,kz,la,lb,lc,li,lk,lr,ls,lt,lu,lv,ly,ma,mc,md,me,mf,mg,mh,mk,ml,mm,mn,mo,mp,mq,mr,ms,mt,mu,mv,mw,mx,my,mz,na,nc,ne,nf,ng,ni,nl,no,np,nr,nu,nz,om,pa,pe,pf,pg,ph,pk,pl,pm,pn,pr,ps,pt,pw,py,qa,re,ro,rs,ru,rw,sa,sb,sc,sd,se,sg,sh,si,sj,sk,sl,sm,sn,so,sr,ss,st,sv,sx,sy,sz,tc,td,tf,tg,th,tj,tk,tl,tm,tn,to,tr,tt,tv,tw,tz,ua,ug,um,us,uy,uz,va,vc,ve,vg,vi,vn,vu,wf,ws,ye,yt,za,zm,zw}.svg',
    {
        query: '?no-inline',
        import: 'default',
        eager: true,
    },
)

// ISO 3166-1: every alpha-2 code with its alpha-3 code. It is also the list of
// what counts as a country here: any other code (ZZ, XX, UK) is no country.
const ALPHA3: Record<string, string> = {
    AD: 'AND', AE: 'ARE', AF: 'AFG', AG: 'ATG', AI: 'AIA', AL: 'ALB', AM: 'ARM', AO: 'AGO', AQ: 'ATA', AR: 'ARG',
    AS: 'ASM', AT: 'AUT', AU: 'AUS', AW: 'ABW', AX: 'ALA', AZ: 'AZE', BA: 'BIH', BB: 'BRB', BD: 'BGD', BE: 'BEL',
    BF: 'BFA', BG: 'BGR', BH: 'BHR', BI: 'BDI', BJ: 'BEN', BL: 'BLM', BM: 'BMU', BN: 'BRN', BO: 'BOL', BQ: 'BES',
    BR: 'BRA', BS: 'BHS', BT: 'BTN', BV: 'BVT', BW: 'BWA', BY: 'BLR', BZ: 'BLZ', CA: 'CAN', CC: 'CCK', CD: 'COD',
    CF: 'CAF', CG: 'COG', CH: 'CHE', CI: 'CIV', CK: 'COK', CL: 'CHL', CM: 'CMR', CN: 'CHN', CO: 'COL', CR: 'CRI',
    CU: 'CUB', CV: 'CPV', CW: 'CUW', CX: 'CXR', CY: 'CYP', CZ: 'CZE', DE: 'DEU', DJ: 'DJI', DK: 'DNK', DM: 'DMA',
    DO: 'DOM', DZ: 'DZA', EC: 'ECU', EE: 'EST', EG: 'EGY', EH: 'ESH', ER: 'ERI', ES: 'ESP', ET: 'ETH', FI: 'FIN',
    FJ: 'FJI', FK: 'FLK', FM: 'FSM', FO: 'FRO', FR: 'FRA', GA: 'GAB', GB: 'GBR', GD: 'GRD', GE: 'GEO', GF: 'GUF',
    GG: 'GGY', GH: 'GHA', GI: 'GIB', GL: 'GRL', GM: 'GMB', GN: 'GIN', GP: 'GLP', GQ: 'GNQ', GR: 'GRC', GS: 'SGS',
    GT: 'GTM', GU: 'GUM', GW: 'GNB', GY: 'GUY', HK: 'HKG', HM: 'HMD', HN: 'HND', HR: 'HRV', HT: 'HTI', HU: 'HUN',
    ID: 'IDN', IE: 'IRL', IL: 'ISR', IM: 'IMN', IN: 'IND', IO: 'IOT', IQ: 'IRQ', IR: 'IRN', IS: 'ISL', IT: 'ITA',
    JE: 'JEY', JM: 'JAM', JO: 'JOR', JP: 'JPN', KE: 'KEN', KG: 'KGZ', KH: 'KHM', KI: 'KIR', KM: 'COM', KN: 'KNA',
    KP: 'PRK', KR: 'KOR', KW: 'KWT', KY: 'CYM', KZ: 'KAZ', LA: 'LAO', LB: 'LBN', LC: 'LCA', LI: 'LIE', LK: 'LKA',
    LR: 'LBR', LS: 'LSO', LT: 'LTU', LU: 'LUX', LV: 'LVA', LY: 'LBY', MA: 'MAR', MC: 'MCO', MD: 'MDA', ME: 'MNE',
    MF: 'MAF', MG: 'MDG', MH: 'MHL', MK: 'MKD', ML: 'MLI', MM: 'MMR', MN: 'MNG', MO: 'MAC', MP: 'MNP', MQ: 'MTQ',
    MR: 'MRT', MS: 'MSR', MT: 'MLT', MU: 'MUS', MV: 'MDV', MW: 'MWI', MX: 'MEX', MY: 'MYS', MZ: 'MOZ', NA: 'NAM',
    NC: 'NCL', NE: 'NER', NF: 'NFK', NG: 'NGA', NI: 'NIC', NL: 'NLD', NO: 'NOR', NP: 'NPL', NR: 'NRU', NU: 'NIU',
    NZ: 'NZL', OM: 'OMN', PA: 'PAN', PE: 'PER', PF: 'PYF', PG: 'PNG', PH: 'PHL', PK: 'PAK', PL: 'POL', PM: 'SPM',
    PN: 'PCN', PR: 'PRI', PS: 'PSE', PT: 'PRT', PW: 'PLW', PY: 'PRY', QA: 'QAT', RE: 'REU', RO: 'ROU', RS: 'SRB',
    RU: 'RUS', RW: 'RWA', SA: 'SAU', SB: 'SLB', SC: 'SYC', SD: 'SDN', SE: 'SWE', SG: 'SGP', SH: 'SHN', SI: 'SVN',
    SJ: 'SJM', SK: 'SVK', SL: 'SLE', SM: 'SMR', SN: 'SEN', SO: 'SOM', SR: 'SUR', SS: 'SSD', ST: 'STP', SV: 'SLV',
    SX: 'SXM', SY: 'SYR', SZ: 'SWZ', TC: 'TCA', TD: 'TCD', TF: 'ATF', TG: 'TGO', TH: 'THA', TJ: 'TJK', TK: 'TKL',
    TL: 'TLS', TM: 'TKM', TN: 'TUN', TO: 'TON', TR: 'TUR', TT: 'TTO', TV: 'TUV', TW: 'TWN', TZ: 'TZA', UA: 'UKR',
    UG: 'UGA', UM: 'UMI', US: 'USA', UY: 'URY', UZ: 'UZB', VA: 'VAT', VC: 'VCT', VE: 'VEN', VG: 'VGB', VI: 'VIR',
    VN: 'VNM', VU: 'VUT', WF: 'WLF', WS: 'WSM', YE: 'YEM', YT: 'MYT', ZA: 'ZAF', ZM: 'ZMB', ZW: 'ZWE',
}

// Other names people type for a country. The list shows the browser's English
// name, which differs between browser versions (Turkey or Türkiye, Swaziland
// or Eswatini), so both the old and the new name of such a country are here.
const ALIASES: Record<string, string[]> = {
    AE: ['UAE', 'Emirates'],
    CD: ['DR Congo', 'DRC', 'Democratic Republic of the Congo'],
    CI: ['Ivory Coast', 'Cote d\'Ivoire'],
    CV: ['Cape Verde', 'Cabo Verde'],
    CZ: ['Czech Republic', 'Czechia'],
    GB: ['UK', 'Great Britain', 'Britain', 'England', 'Scotland', 'Wales', 'Northern Ireland'],
    KR: ['Korea'],
    MK: ['Macedonia'],
    MM: ['Burma', 'Myanmar'],
    MO: ['Macau', 'Macao'],
    NL: ['Holland', 'The Netherlands'],
    PS: ['Palestine'],
    RU: ['Russian Federation'],
    SZ: ['Swaziland', 'Eswatini'],
    TL: ['East Timor', 'Timor-Leste'],
    TR: ['Turkey', 'Turkiye'],
    US: ['USA', 'America', 'United States of America'],
    VA: ['Holy See', 'Vatican'],
}

// The popup's country line has room for this many characters of a name
const MAX_NAME_LENGTH = 17

export interface Country {
    /** ISO 3166-1 alpha-2, upper case. */
    code: string
    /** Full English name. */
    name: string
    /** URL of the country's round flag, a file of this build. */
    flag: string
}

const flagOf = (code: string): string | undefined =>
    flagUrls[`/node_modules/circle-flags/flags/${code.toLowerCase()}.svg`]

// What a search compares: no accents, no capitals, a straight apostrophe, and
// "and" for "&", so "cote d'ivoire" and "trinidad and tobago" find the names
// the list writes as "Côte d’Ivoire" and "Trinidad & Tobago".
const fold = (text: string) => text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[’‘`]/g, '\'')
    .replace(/&/g, ' and ')
    .replace(/\s+/g, ' ')
    .trim()

// "St. Lucia" and "st lucia" as "saint lucia". Only a whole word: the "st" of
// "Estonia" stays, and so does a bare "st" the user has only begun to type.
const spellSaint = (folded: string) => folded.replace(/\bst\.(?=\s|$)|\bst(?=\s)/g, 'saint')

let countries: Country[] | undefined
// Per country code: every text a search may match, folded
let searchTexts: Map<string, string[]> | undefined

/** Every ISO 3166-1 country that has a flag file, A to Z by English name. */
export const getCountries = (): Country[] => {
    if (countries) return countries
    const names = new Intl.DisplayNames(['en'], { type: 'region' })
    const list: Country[] = []
    const texts = new Map<string, string[]>()
    for (const code of Object.keys(ALPHA3)) {
        const flag = flagOf(code)
        const name = names.of(code)
        // A browser that does not know a code hands the code itself back
        if (!flag || !name || name === code) continue
        list.push({ code, name, flag })
        const folded = [name, ...(ALIASES[code] ?? [])].map(fold)
        texts.set(code, [...new Set([...folded, ...folded.map(spellSaint)])])
    }
    searchTexts = texts
    countries = list.sort((a, b) => a.name.localeCompare(b.name, 'en'))
    return countries
}

/** The listed country of an alpha-2 code. Undefined for anything else, which callers treat as no country. */
export const findCountry = (code: unknown): Country | undefined =>
    typeof code === 'string' ? getCountries().find(country => country.code === code) : undefined

/** A country's name as the country line writes it: a long name gives way to its alpha-3 code. */
export const shortCountryName = ({ code, name }: Country): string =>
    name.length > MAX_NAME_LENGTH ? ALPHA3[code] : name

/** The countries whose name or other name holds `query`, or whose alpha-2 or alpha-3 code is `query`. */
export const searchCountries = (query: string): Country[] => {
    const all = getCountries()
    const wanted = fold(query)
    if (!wanted) return all
    const wantedSaint = spellSaint(wanted)
    return all.filter(({ code }) =>
        code.toLowerCase() === wanted
        || ALPHA3[code].toLowerCase() === wanted
        || searchTexts?.get(code)?.some(text => text.includes(wanted) || text.includes(wantedSaint)))
}
