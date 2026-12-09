import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { collectSources } from '../../server/verdict/authorities.ts'
import { listCitedHomes } from '../../server/verdict/citedHomes.ts'
import { homeJsonLd } from './homeJsonLd.ts'
import { isPublicPath, normalizePath, PUBLIC_PATHS, publicUrl, SITE_ORIGIN } from './publicPages.ts'
import { pageTitles, siteMetadata } from './siteMetadata.ts'
import { messages } from '../i18n/messages.ts'
import { seedFile } from '../../utils/testHelpers.ts'

const root = new URL('../../../../', import.meta.url)

function readRepo(path: string): string {
  return readFileSync(new URL(path, root), 'utf8')
}

function leafKeys(value: unknown, prefix = ''): string[] {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return [prefix]
  return Object.entries(value).flatMap(([key, child]) => leafKeys(child, prefix ? `${prefix}.${key}` : key))
}

test('public pages are only the home, about, and privacy documents', () => {
  assert.deepEqual(PUBLIC_PATHS, ['/', '/about', '/privacy-policy'])
  assert.equal(normalizePath('/about/'), '/about')
  assert.equal(normalizePath('/privacy-policy?x=1'), '/privacy-policy')
  assert.equal(normalizePath(''), '/')
  assert.equal(isPublicPath('/about'), true)
  assert.equal(isPublicPath('/pork'), false)
  assert.equal(publicUrl('/'), `${SITE_ORIGIN}/`)
  assert.equal(publicUrl('/about'), `${SITE_ORIGIN}/about`)
  assert.equal(publicUrl('/privacy-policy'), `${SITE_ORIGIN}/privacy-policy`)
  assert.throws(() => publicUrl('/pork'), /Not a public page/)
})

test('robots.txt allows the public pages and does not list lookup items', () => {
  const robots = readRepo('public/robots.txt')
  const allows = [...robots.matchAll(/^Allow:\s*(\S+)\s*$/gm)].map((match) => match[1])
  assert.deepEqual(allows, ['/', '/about', '/privacy-policy'])
  assert.match(robots, /^Disallow:\s*\/api\/\s*$/m)
  assert.match(robots, new RegExp(`^Sitemap:\\s*${SITE_ORIGIN}/sitemap\\.xml\\s*$`, 'm'))
  assert.doesNotMatch(robots, /\/pork|\/gelatin|\?q=/)
})

test('sitemap lists only the production public pages', () => {
  const sitemap = readRepo('public/sitemap.xml')
  const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1])
  assert.deepEqual(
    locs,
    PUBLIC_PATHS.map((path) => publicUrl(path)),
  )
  assert.match(sitemap, /xmlns="http:\/\/www\.sitemaps\.org\/schemas\/sitemap\/0\.9"/)
  assert.doesNotMatch(sitemap, /\?q=|\/api\/|\/pork|\/gelatin/)
})

test('home JSON-LD is WebSite, WebApplication, and a how-it-works FAQ', () => {
  const homePage = readRepo('src/app/page.tsx')
  assert.match(homePage, /application\/ld\+json/)
  assert.match(homePage, /id="home-jsonld"/)
  assert.match(homePage, /homeJsonLd/)

  const types = homeJsonLd['@graph'].map((node) => node['@type'])
  assert.deepEqual(types, ['WebSite', 'WebApplication', 'FAQPage'])

  const [website, app, faq] = homeJsonLd['@graph']
  assert.ok(website && app && faq)
  assert.equal(website.url, `${SITE_ORIGIN}/`)
  assert.equal(website.description, messages.en.footer.note)
  assert.deepEqual(website.inLanguage, ['en', 'ar', 'de', 'fr'])
  assert.equal(app.description, messages.en.how.body)
  assert.equal(app.applicationCategory, 'ReferenceApplication')
  assert.equal(faq.mainEntity?.[0]?.name, messages.en.how.title)
  assert.equal(faq.mainEntity?.[0]?.acceptedAnswer.text, messages.en.how.body)
  assert.equal(faq.url, `${SITE_ORIGIN}/`)

  for (const text of [messages.en.footer.note, messages.en.how.body, messages.en.about.lead]) {
    assert.match(text, /not a fatwa mill|ليس مطحنة فتاوى|keine Fatwa-Mühle|pas un moulin à fatwas/i)
    assert.match(text, /not a substitute for a qualified scholar|ليس بديلًا عن عالم مؤهّل|kein Ersatz für einen qualifizierten Gelehrten|ne remplace pas un savant qualifié/i)
  }
  assert.match(messages.en.how.body, /there is no voting/)
  assert.match(messages.en.how.body, /both sides/)
  assert.match(messages.en.how.body, /no suggestion queue/)
  assert.doesNotMatch(JSON.stringify(messages), /review queue|queued for review|Suggest an item|\/api\/suggest/i)
  assert.match(messages.en.footer.note, /does not claim religious or medical authority/)
  assert.doesNotMatch(JSON.stringify(homeJsonLd), /certified halal|we issue fatwas|medical diagnosis|SearchAction|search_term_string|\?q=/i)

  assert.equal(siteMetadata.origin, SITE_ORIGIN)
  assert.match(readRepo('src/app/layout.tsx'), /canonical: publicUrl\('\/'\)/)
})

test('home share meta defines the three verdicts in plain language', () => {
  const description = siteMetadata.description
  assert.equal(description, messages.en.seo.description)
  assert.match(description, /halal \(permitted in Islam\)/)
  assert.match(description, /haram \(not permitted\)/)
  assert.match(description, /unclear \(scholars disagree\)/)
  assert.equal(siteMetadata.ogImage.url, `${SITE_ORIGIN}/og.png`)
  const layout = readRepo('src/app/layout.tsx')
  assert.match(layout, /openGraph:/)
  assert.match(layout, /twitter:/)
  assert.match(layout, /siteMetadata\.description/)
})

test('about and privacy pages drop home JSON-LD and set their own canonical', () => {
  for (const path of ['/about', '/privacy-policy'] as const) {
    const page = readRepo(`src/app/(pages)${path}/page.tsx`)
    assert.doesNotMatch(page, /application\/ld\+json/)
    assert.doesNotMatch(page, /home-jsonld/)
    assert.match(page, /canonical: publicUrl\(routes\.(about|privacyPolicy)\)/)
    assert.ok(pageTitles[path])
  }
})

test('cited homes are exactly the sites already named in the seed', () => {
  const homes = listCitedHomes(seedFile.items)
  const seedUrls = seedFile.items.flatMap((item) => collectSources(item).map((source) => source.url).filter(Boolean))
  const origins = new Set(seedUrls.map((url) => new URL(url).origin))

  assert.deepEqual(
    homes.map((home) => home.href).sort(),
    [...origins].sort(),
  )

  for (const home of homes) {
    const url = new URL(home.href)
    assert.equal(url.origin, home.href)
    assert.equal(url.pathname, '/')
    assert.equal(url.search, '')
    assert.ok(home.authorities.length >= 1)
    for (const authority of home.authorities) {
      const cited = seedFile.items.some((item) =>
        collectSources(item).some(
          (source) => source.url && new URL(source.url).origin === home.href && source.authority === authority,
        ),
      )
      assert.equal(cited, true, `${authority} @ ${home.href}`)
    }
  }
})

test('about, privacy, and footer copy exists in every language', () => {
  const required = leafKeys({
    how: messages.en.how,
    about: messages.en.about,
    privacy: messages.en.privacy,
    nav: messages.en.nav,
    footer: messages.en.footer,
  })
  for (const lang of ['en', 'ar', 'de', 'fr'] as const) {
    const keys = new Set(leafKeys(messages[lang]))
    for (const key of required) {
      assert.equal(keys.has(key), true, `${lang} missing ${key}`)
      const value = key
        .split('.')
        .reduce<unknown>((node, part) => (node as Record<string, unknown> | undefined)?.[part], messages[lang])
      assert.equal(typeof value, 'string')
      assert.ok(String(value).trim().length > 0, `${lang} ${key} is empty`)
    }
  }
})

test('print stylesheet keeps the verdict and citation URLs and hides chrome', () => {
  const css = readRepo('src/lib/application/App.scss')
  assert.match(css, /@media print/)
  assert.match(css, /\[data-print-hide\]/)
  assert.match(css, /\.MuiModal-root/)
  assert.match(css, /\.MuiTooltip-popper/)
  assert.match(css, /\.print-only/)
  assert.match(css, /a\.print-append-url\[href\]::after/)
  assert.match(css, /content:\s*" \(" attr\(href\) "\)"/)
  assert.match(css, /#verdict:has\(article\)/)

  const header = readRepo('src/components/ApplicationBar/ApplicationBar.tsx')
  const footer = readRepo('src/components/Footer/Footer.tsx')
  const card = readRepo('src/app/features/Lookup/features/VerdictCard.tsx')
  const ads = readRepo('src/components/AdSlot/AdSlot.tsx')
  const home = readRepo('src/app/features/Lookup/Lookup.tsx')
  assert.match(header, /data-print-hide/)
  assert.match(header, /SettingsMenuButton/)
  assert.match(footer, /data-print-hide/)
  assert.match(footer, /to=\{routes\.about\}/)
  assert.match(footer, /to=\{routes\.privacyPolicy\}/)
  assert.match(card, /className="print-only"/)
  assert.match(card, /className="print-append-url"/)
  assert.match(card, /data-print-hide/)
  assert.match(card, /verdict-status-gloss/)
  assert.match(card, /Tooltip/)
  assert.match(card, /verdict\.gloss/)
  assert.match(card, /verdict\.fatwa/)
  assert.match(ads, /data-print-hide/)
  assert.ok((home.match(/data-print-hide/g) || []).length >= 5)
})

test('settings keep client-core switchers and a plain-explanations toggle', () => {
  const settings = readRepo('src/components/ApplicationBar/features/SettingsMenuButton.tsx')
  const card = readRepo('src/app/features/Lookup/features/VerdictCard.tsx')
  assert.match(settings, /ThemeSwitcher/)
  assert.match(settings, /LanguageSwitcher/)
  assert.match(settings, /@yasserzakywafaa\/client-core\/web/)
  // The gear opens client-core's SettingsPanel; the pill ThemeSwitcher uses palette.primary.main
  // (no accentColor override) and language is a segmented row.
  assert.match(settings, /<SettingsPanel\b/)
  assert.match(settings, /<SettingsPanelRow\b/)
  assert.match(settings, /variant='segmented'/)
  assert.doesNotMatch(settings, /accentColor=/)
  assert.doesNotMatch(settings, /MenuItem|role="menuitemradio"/)
  assert.doesNotMatch(settings, /#14315D/)
  assert.doesNotMatch(settings, /plainExplanations|<Switch/)
  assert.match(card, /verdict\.gloss/)
  assert.doesNotMatch(card, /usePlainExplanations/)
})
