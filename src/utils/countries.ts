// The country picker's data: the list of countries with their flags, and the
// search over it. Only the picker imports this module, and the picker is
// loaded when it opens, so none of this is in the script every user loads.
// What the popup's country line needs lives in countryCodes.ts.
//
// Flags are the circle-flags set (MIT), taken from the npm package and emitted
// into the build as files: the privacy rules allow no request to a third-party
// host. `no-inline` keeps each flag a file of its own instead of a data URI in
// the script, so this module only carries their URLs and the browser fetches
// just the flags that are on screen.
//
// The pattern has to be a literal, so it names every code of ALPHA3 in
// countryCodes.ts (keep the two in step): the package also ships two-letter
// files that are no ISO country, and a plain `??.svg` would put those in the
// build too. A code that is missing here simply drops out of the list.
import { ALPHA3, countryName } from './countryCodes'

const flagUrls = import.meta.glob<string>(
    '/node_modules/circle-flags/flags/{ad,ae,af,ag,ai,al,am,ao,aq,ar,as,at,au,aw,ax,az,ba,bb,bd,be,bf,bg,bh,bi,bj,bl,bm,bn,bo,bq,br,bs,bt,bv,bw,by,bz,ca,cc,cd,cf,cg,ch,ci,ck,cl,cm,cn,co,cr,cu,cv,cw,cx,cy,cz,de,dj,dk,dm,do,dz,ec,ee,eg,eh,er,es,et,fi,fj,fk,fm,fo,fr,ga,gb,gd,ge,gf,gg,gh,gi,gl,gm,gn,gp,gq,gr,gs,gt,gu,gw,gy,hk,hm,hn,hr,ht,hu,id,ie,il,im,in,io,iq,ir,is,it,je,jm,jo,jp,ke,kg,kh,ki,km,kn,kp,kr,kw,ky,kz,la,lb,lc,li,lk,lr,ls,lt,lu,lv,ly,ma,mc,md,me,mf,mg,mh,mk,ml,mm,mn,mo,mp,mq,mr,ms,mt,mu,mv,mw,mx,my,mz,na,nc,ne,nf,ng,ni,nl,no,np,nr,nu,nz,om,pa,pe,pf,pg,ph,pk,pl,pm,pn,pr,ps,pt,pw,py,qa,re,ro,rs,ru,rw,sa,sb,sc,sd,se,sg,sh,si,sj,sk,sl,sm,sn,so,sr,ss,st,sv,sx,sy,sz,tc,td,tf,tg,th,tj,tk,tl,tm,tn,to,tr,tt,tv,tw,tz,ua,ug,um,us,uy,uz,va,vc,ve,vg,vi,vn,vu,wf,ws,ye,yt,za,zm,zw}.svg',
    {
        query: '?no-inline',
        import: 'default',
        eager: true,
    },
)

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
    const list: Country[] = []
    const texts = new Map<string, string[]>()
    for (const code of Object.keys(ALPHA3)) {
        const flag = flagOf(code)
        const name = countryName(code)
        if (!flag || !name) continue
        list.push({ code, name, flag })
        const folded = [name, ...(ALIASES[code] ?? [])].map(fold)
        texts.set(code, [...new Set([...folded, ...folded.map(spellSaint)])])
    }
    searchTexts = texts
    countries = list.sort((a, b) => a.name.localeCompare(b.name, 'en'))
    return countries
}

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
