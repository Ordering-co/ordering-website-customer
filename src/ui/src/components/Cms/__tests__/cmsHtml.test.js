import { describe, expect, it } from 'vitest'
import { cleanCmsHtml, cmsOutline, cmsReadingMinutes, demoteCmsH1, stripCmsTitle, wrapCmsTables } from '../cmsHtml'

const dom = (html) => {
  const el = document.createElement('div')
  el.innerHTML = html
  return el
}

// The shape of the real orderingv1 pages: a <style> for body and .container, colors and fonts in line,
// a line-clamp on every answer and a panel link with an icon next to each question.
const ORDERINGV1 = `<style>body{font-family:Arial;background:#f4f4f4}.container{background:#fff;padding:20px}h3{color:#333}</style>
<div class="container" style="color:#333;font-family:Georgia">
<h3 style="color:#333">Terms and Conditions</h3>
<h4 style="font-size:12px">1. Introduction</h4>
<p style="display:-webkit-box;-webkit-line-clamp:3;overflow:hidden">Welcome! <strong style="color:red">Please</strong> read <a class="lnk" href="https://example.com/terms" style="color:blue">this</a>.</p>
<table class="t" style="width:900px"><tbody><tr><td colspan="2" style="color:#000">Cell</td></tr></tbody></table>
<img class="pic" style="width:2000px" src="https://example.com/a.png" alt="A">
<iframe width="560" height="315" src="https://www.youtube.com/embed/abc" style="border:0" allowfullscreen></iframe>
</div>`

describe('cleanCmsHtml', () => {
  it('drops the owner style: <style>, <link>, style attributes and classes', () => {
    const out = cleanCmsHtml(`${ORDERINGV1}<link rel="stylesheet" href="https://example.com/x.css">`)
    expect(out).not.toMatch(/<style|<link|style=|class=|color|font-family|line-clamp|900px/i)
  })

  it('keeps structure, bold, links, tables, images and iframes', () => {
    const el = dom(cleanCmsHtml(ORDERINGV1))
    expect(el.querySelector('h3').textContent).toBe('Terms and Conditions')
    expect(el.querySelector('h4').textContent).toBe('1. Introduction')
    expect(el.querySelector('strong').textContent).toBe('Please')
    expect(el.querySelector('a').getAttribute('href')).toBe('https://example.com/terms')
    expect(el.querySelector('td').getAttribute('colspan')).toBe('2')
    expect(el.querySelector('img').getAttribute('src')).toBe('https://example.com/a.png')
    expect(el.querySelector('img').getAttribute('alt')).toBe('A')
    expect(el.querySelector('iframe').getAttribute('src')).toBe('https://www.youtube.com/embed/abc')
    expect(el.querySelector('iframe').hasAttribute('allowfullscreen')).toBe(true)
  })

  it('unwraps what it does not know and keeps its text', () => {
    expect(cleanCmsHtml('<center><font color="red">Hello <b>you</b></font></center>')).toBe('Hello <b>you</b>')
  })

  it.each([
    ['<script>', '<p>a</p><script>alert(1)</script>'],
    ['onerror', '<img src="x" onerror="alert(1)">'],
    ['onclick', '<p onclick="alert(1)">a</p>'],
    ['javascript: link', '<a href="javascript:alert(1)">a</a>'],
    ['javascript: with control characters', '<a href="java\tscr\nipt:alert(1)">a</a>'],
    ['javascript: in upper case', '<a href=" JavaScript:alert(1)">a</a>'],
    ['javascript: as an entity', '<a href="&#106;avascript:alert(1)">a</a>'],
    ['data: link', '<a href="data:text/html;base64,PHNjcmlwdD5hbGVydCgxKTwvc2NyaXB0Pg==">a</a>'],
    ['vbscript: link', '<a href="vbscript:msgbox(1)">a</a>'],
    ['javascript: iframe', '<iframe src="javascript:alert(1)"></iframe>'],
    ['srcdoc iframe', '<iframe src="https://example.com" srcdoc="<script>alert(1)</script>"></iframe>'],
    ['svg onload', '<svg onload="alert(1)"><script>alert(1)</script></svg>'],
    ['svg inside math', '<math><mtext><table><mglyph><svg><mtext><textarea><path id="</textarea><img onerror=alert(1) src>"></textarea>'],
    ['noscript', '<noscript><p title="</noscript><img src=x onerror=alert(1)>"></noscript>'],
    ['iframe raw text', '<iframe src="https://example.com"><img src=x onerror=alert(1)></iframe>'],
    ['a form', '<form action="https://evil.example"><input name="x"><button>go</button></form>'],
    ['an object', '<object data="https://evil.example/x.swf"></object><embed src="https://evil.example/x.swf">']
  ])('removes %s', (_name, html) => {
    const out = cleanCmsHtml(html)
    const el = dom(out)
    expect(out).not.toMatch(/<script|<svg|<math|<form|<input|<object|<embed|<noscript|srcdoc|javascript:|vbscript:|data:text/i)
    expect(el.querySelectorAll('[onerror],[onclick],[onload]')).toHaveLength(0)
    el.querySelectorAll('a,iframe').forEach((node) => {
      expect(node.getAttribute('href') || node.getAttribute('src') || '').not.toMatch(/^\s*(javascript|data|vbscript):/i)
    })
  })

  it('a safe image keeps its data: source; any other data: is gone', () => {
    expect(cleanCmsHtml('<img src="data:image/png;base64,iVBORw0KGgo=">')).toContain('data:image/png;base64')
    expect(cleanCmsHtml('<img src="data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=">')).not.toContain('data:')
  })

  it('keeps mail, phone and relative links; external ones with target _blank are noopener', () => {
    const el = dom(cleanCmsHtml('<a href="mailto:a@b.co">m</a><a href="tel:+15551234">t</a><a href="/help">h</a><a href="https://x.co" target="_blank">x</a>'))
    const hrefs = [...el.querySelectorAll('a')].map((a) => a.getAttribute('href'))
    expect(hrefs).toEqual(['mailto:a@b.co', 'tel:+15551234', '/help', 'https://x.co'])
    expect(el.querySelectorAll('a')[3].getAttribute('rel')).toBe('noopener noreferrer')
  })

  it('an iframe without a safe source, or a relative one, is removed', () => {
    expect(cleanCmsHtml('<iframe src="/admin"></iframe>')).toBe('')
    expect(cleanCmsHtml('<iframe></iframe>')).toBe('')
  })

  it('the owner\'s own anchors keep working under a prefix and cannot clobber the app', () => {
    const el = dom(cleanCmsHtml('<h3 id="location">Where</h3><a name="old"></a><a href="#location">go</a><a href="#old">old</a>'))
    expect(el.querySelector('h3').id).toBe('cms-u-location')
    expect(el.querySelector('a[id]').id).toBe('cms-u-old')
    expect([...el.querySelectorAll('a[href]')].map((a) => a.getAttribute('href'))).toEqual(['#cms-u-location', '#cms-u-old'])
  })

  it('cleaning twice gives the same result', () => {
    const once = cleanCmsHtml(ORDERINGV1 + '<h3 id="x">x</h3><a href="#x">x</a>')
    expect(cleanCmsHtml(once)).toBe(once)
  })

  it('has nothing to clean for an empty or missing page', () => {
    expect(cleanCmsHtml('')).toBe('')
    expect(cleanCmsHtml('   ')).toBe('')
    expect(cleanCmsHtml(null)).toBe('')
    expect(cleanCmsHtml(undefined)).toBe('')
  })
})

describe('cmsOutline', () => {
  const html = '<h2>Intro</h2><p>a</p><h3>Scope</h3><h4>Details</h4><h2>Intro</h2><h2>  </h2><h2>Término único</h2>'

  it('gives each heading an id and lists them with their level', () => {
    const { html: out, headings } = cmsOutline(html)
    expect(headings.map((h) => [h.text, h.level])).toEqual([['Intro', 2], ['Scope', 3], ['Details', 4], ['Intro', 2], ['Término único', 2]])
    const el = dom(out)
    headings.forEach((h) => expect(el.querySelector(`#${h.id}`).textContent.trim()).toBe(h.text))
  })

  it('the ids are unique and the same on every run', () => {
    const a = cmsOutline(html).headings.map((h) => h.id)
    expect(new Set(a).size).toBe(a.length)
    expect(cmsOutline(html).headings.map((h) => h.id)).toEqual(a)
    expect(a[4]).toBe('cms-s6-termino-unico')
  })

  it('also cleans the HTML, and a heading the owner already identified keeps its id', () => {
    const { html: out, headings } = cmsOutline('<h2 id="faq" style="color:red" class="x">Questions</h2><script>alert(1)</script>')
    expect(out).toBe('<h2 id="cms-u-faq">Questions</h2>')
    expect(headings).toEqual([{ id: 'cms-u-faq', text: 'Questions', level: 2 }])
  })

  it('is the same after being cleaned first', () => {
    const cleaned = cleanCmsHtml(html)
    expect(cmsOutline(cleaned)).toEqual(cmsOutline(html))
  })

  it('has no headings for an empty page', () => {
    expect(cmsOutline('')).toEqual({ html: '', headings: [] })
    expect(cmsOutline(null)).toEqual({ html: '', headings: [] })
  })
})

// What the output of every function must be, however hostile the input: parsed again (and again, as a browser does
// with what React puts in the page) it has no event handler, no autofocus, no tag that runs or loads something it
// should not, and none of the `<img src=x>` the vectors try to inject.
const reparse = (html) => {
  const el = document.createElement('div')
  el.innerHTML = html
  return el
}
const expectInert = (html) => {
  let el = reparse(html)
  for (let pass = 0; pass < 2; pass++) {
    el.querySelectorAll('*').forEach((node) => {
      expect(node.localName).not.toMatch(/^(script|style|link|svg|math|form|input|object|embed|noscript|template)$/)
      Array.from(node.attributes).forEach((attr) => {
        expect(attr.name).not.toMatch(/^(on|autofocus|style)/)
        // the only class is the box of a table, which is ours
        if (attr.name === 'class') expect(attr.value).toBe('cms-table')
      })
    })
    expect(el.querySelector('img[src="x"]')).toBeNull()
    el = reparse(el.innerHTML)
  }
}

// `<table`, `</h1>` and `<img` inside the value of an attribute: text for the browser, a tag for a regular expression
const IN_ATTRIBUTES = [
  ['a <table in a title', '<p>x</p><a title="<table onmouseover=alert(1) x=">link</a><table><tbody><tr><td>T</td></tr></tbody></table>'],
  ['a <table in an alt', '<img alt="<table autofocus onfocus=alert(1) x=" src="https://example.com/a.png"><table><tbody><tr><td>T</td></tr></tbody></table>'],
  ['a </h1> in an id', '<h1 id="x>Page</h1><img src=x onerror=alert(1)>">Page</h1><p>a</p>'],
  ['a </h1> in a title', '<h1 title="</h1><img src=x onerror=alert(1)>">Page</h1><p>a</p>'],
  ['a </table> in a title', '<table title="</table><img src=x onerror=alert(1)>"><tbody><tr><td>T</td></tr></tbody></table>']
]

describe('every function answers safe HTML by itself', () => {
  it.each(IN_ATTRIBUTES)('%s', (_name, html) => {
    const outputs = [
      cleanCmsHtml(html),
      stripCmsTitle(html, 'Page'),
      stripCmsTitle(html, 'Another name'),
      demoteCmsH1(html),
      wrapCmsTables(html, 'Table'),
      cmsOutline(html).html,
      // as the page chains them
      wrapCmsTables(cmsOutline(demoteCmsH1(stripCmsTitle(html, 'Page'))).html, 'Table')
    ]
    outputs.forEach(expectInert)
  })

  it('a table is wrapped once even when "<table" is in an attribute, and the label cannot leave its attribute', () => {
    const el = reparse(wrapCmsTables(IN_ATTRIBUTES[0][1], '"><img src=x onerror=alert(1)>'))
    expect(el.querySelectorAll('.cms-table')).toHaveLength(1)
    expect(el.querySelectorAll('table')).toHaveLength(1)
    expect(el.querySelector('.cms-table')).toHaveAttribute('role', 'region')
    expect(el.querySelector('.cms-table')).toHaveAttribute('tabindex', '0')
    expect(el.querySelector('.cms-table').getAttribute('aria-label')).toBe('"><img src=x onerror=alert(1)>')
    expectInert(el.innerHTML)
    expect(el.querySelector('a').hasAttribute('title')).toBe(true)
    expect(el.querySelector('a').getAttribute('title')).toBe('<table onmouseover=alert(1) x=')
  })

  it('nested tables are each in their box', () => {
    const el = reparse(wrapCmsTables('<table><tbody><tr><td><table><tbody><tr><td>in</td></tr></tbody></table></td></tr></tbody></table>', 'T'))
    expect(el.querySelectorAll('.cms-table')).toHaveLength(2)
  })

  it('demotes each h1 with its id and its content, and nothing else', () => {
    const el = reparse(demoteCmsH1('<h1 id="a">One <b>bold</b></h1><h2>Two</h2><p>h1</p><h1>Three</h1>'))
    expect(el.querySelectorAll('h1')).toHaveLength(0)
    expect(Array.from(el.querySelectorAll('h2')).map((h) => h.textContent)).toEqual(['One bold', 'Two', 'Three'])
    expect(el.querySelector('h2').id).toBe('cms-u-a')
    expect(el.querySelector('h2 b')).toBeTruthy()
    expect(el.querySelector('p').textContent).toBe('h1')
  })

  it('removes the title heading that repeats the name, whatever its attributes say', () => {
    const el = reparse(stripCmsTitle(IN_ATTRIBUTES[2][1], 'Page'))
    expect(el.querySelector('h1, h2')).toBeNull()
    expect(el.textContent).toBe('a')
  })
})

describe('cmsReadingMinutes', () => {
  it('counts the words of the page, not its markup or its scripts: 200 a minute, one at least', () => {
    const words = Array.from({ length: 450 }, () => 'word').join(' ')
    expect(cmsReadingMinutes(`<p title="${words}">${words}</p><script>${words}</script>`)).toBe(2)
    expect(cmsReadingMinutes('<p>short</p>')).toBe(1)
    expect(cmsReadingMinutes('')).toBe(1)
    expect(cmsReadingMinutes(null)).toBe(1)
  })
})

describe('links with a target', () => {
  const link = (attrs) => reparse(cleanCmsHtml(`<a href="https://example.com" ${attrs}>x</a>`)).querySelector('a')

  it('any target, in any case, comes with rel noopener noreferrer; only _blank stays', () => {
    expect(link('target="_blank"').getAttribute('target')).toBe('_blank')
    expect(link('target="_BLANK"').getAttribute('target')).toBe('_blank')
    expect(link('target="_BLANK"').getAttribute('rel')).toBe('noopener noreferrer')
    const top = link('target="_TOP"')
    expect(top.hasAttribute('target')).toBe(false)
    expect(top.getAttribute('rel')).toBe('noopener noreferrer')
    expect(link('target="somewindow"').hasAttribute('target')).toBe(false)
  })

  it('a link without target keeps no rel of ours', () => {
    expect(link('').hasAttribute('target')).toBe(false)
    expect(link('').hasAttribute('rel')).toBe(false)
  })

  it('the name of an anchor becomes its id and is not kept', () => {
    const a = reparse(cleanCmsHtml('<a name="old">x</a>')).querySelector('a')
    expect(a.id).toBe('cms-u-old')
    expect(a.hasAttribute('name')).toBe(false)
  })

  it('an id is only letters, digits and _ . : -, in the id and in the link to it', () => {
    const el = reparse(cleanCmsHtml('<h2 id="a b&quot;c">T</h2><a href="#a b&quot;c">go</a>'))
    expect(el.querySelector('h2').id).toBe('cms-u-a-b-c')
    expect(el.querySelector('a').getAttribute('href')).toBe('#cms-u-a-b-c')
  })
})

describe('video, audio and pictures', () => {
  const MEDIA = '<video controls autoplay poster="https://example.com/p.jpg" width="320" height="180" muted loop playsinline onplay="alert(1)" src="https://example.com/v.mp4"><source src="https://example.com/v.webm" type="video/webm"><source src="javascript:alert(1)" type="video/mp4"><track src="x.vtt">Your browser has no video.</video>' +
    '<audio controls autoplay loop src="//example.com/a.mp3"></audio>' +
    '<picture><source srcset="https://example.com/a.webp 1x, https://example.com/b.webp 2x" media="(min-width: 600px)" type="image/webp"><img src="https://example.com/a.png" srcset="javascript:alert(1) 1x" alt="A"></picture>'

  it('keeps them with their harmless attributes and never autoplay', () => {
    const el = reparse(cleanCmsHtml(MEDIA))
    const video = el.querySelector('video')
    ;['controls', 'poster', 'width', 'height', 'muted', 'loop', 'playsinline', 'src'].forEach((name) => expect(video.hasAttribute(name)).toBe(true))
    expect(video.hasAttribute('autoplay')).toBe(false)
    expect(video.hasAttribute('onplay')).toBe(false)
    expect(video.textContent).toBe('Your browser has no video.')
    expect(el.querySelector('track')).toBeNull()
    const audio = el.querySelector('audio')
    expect(audio.getAttribute('src')).toBe('//example.com/a.mp3')
    expect(audio.hasAttribute('autoplay')).toBe(false)
    expect(audio.hasAttribute('controls')).toBe(true)
    const sources = el.querySelectorAll('video source')
    expect(sources[0].getAttribute('src')).toBe('https://example.com/v.webm')
    expect(sources[0].getAttribute('type')).toBe('video/webm')
    expect(sources[1].hasAttribute('src')).toBe(false)
    const picture = el.querySelector('picture')
    expect(picture.querySelector('source').getAttribute('srcset')).toBe('https://example.com/a.webp 1x, https://example.com/b.webp 2x')
    expect(picture.querySelector('source').getAttribute('media')).toBe('(min-width: 600px)')
    expect(picture.querySelector('img').hasAttribute('srcset')).toBe(false)
    expect(picture.querySelector('img').getAttribute('src')).toBe('https://example.com/a.png')
    expectInert(cleanCmsHtml(MEDIA))
  })

  it.each([
    ['a javascript: source', '<video src="javascript:alert(1)"></video>', 'src'],
    ['a javascript: poster', '<video poster="javascript:alert(1)"></video>', 'poster'],
    ['a data: poster', '<video poster="data:image/png;base64,iVBORw0KGgo="></video>', 'poster'],
    ['a data: audio', '<audio src="data:audio/mpeg;base64,AAAA"></audio>', 'src'],
    ['a srcset with a bad candidate', '<picture><source srcset="https://example.com/a.webp 1x, javascript:alert(1) 2x"></picture>', 'srcset']
  ])('drops %s', (_name, html, attr) => {
    const el = reparse(cleanCmsHtml(html))
    expect(el.querySelector('video, audio, source').hasAttribute(attr)).toBe(false)
  })
})

describe('stripCmsTitle', () => {
  it('removes a first heading that repeats the page name, in any case and with markup', () => {
    expect(stripCmsTitle('<h3> Terms  and <b>Conditions</b></h3><p>a</p>', 'terms and conditions')).toBe('<p>a</p>')
    expect(stripCmsTitle('\n<h1>FAQ</h1><p>a</p>', 'FAQ')).toBe('<p>a</p>')
  })

  it('keeps it when it says something else, or it is not the first thing', () => {
    expect(stripCmsTitle('<h3>Intro</h3><p>a</p>', 'Terms')).toBe('<h3>Intro</h3><p>a</p>')
    expect(stripCmsTitle('<p>a</p><h3>Terms</h3>', 'Terms')).toBe('<p>a</p><h3>Terms</h3>')
  })

  it('handles no HTML or no name', () => {
    expect(stripCmsTitle('', 'Terms')).toBe('')
    expect(stripCmsTitle(null, 'Terms')).toBe('')
    expect(stripCmsTitle('<h3>Terms</h3>', null)).toBe('<h3>Terms</h3>')
  })

  it('finds the title inside the divs that open the page (the owner\'s .container), and only there', () => {
    expect(stripCmsTitle('<div class="container"><h3>Terms</h3><h4>1. A</h4></div>', 'Terms')).toBe('<div><h4>1. A</h4></div>')
    expect(stripCmsTitle('<div><div><h3>Terms</h3></div><p>a</p></div>', 'Terms')).toBe('<div><div></div><p>a</p></div>')
    expect(stripCmsTitle('<div><p>a</p><h3>Terms</h3></div>', 'Terms')).toBe('<div><p>a</p><h3>Terms</h3></div>')
  })
})

describe('cleanCmsHtml with keepLooks', () => {
  const EVIL = `<div class="cols" style="display:flex" onclick="alert(1)"><script>alert(2)</script><style>body{display:none}</style>
<img src="x" onerror="alert(3)"><a href="javascript:alert(4)" class="btn">Go</a><iframe src="javascript:alert(5)"></iframe>
<svg onload="alert(6)"></svg><p style="color:red">Hi</p></div>`

  it('keeps the owner class and style but runs nothing', () => {
    const out = cleanCmsHtml(EVIL, { keepLooks: true })
    expect(out).not.toMatch(/<script|<style|onclick|onerror|onload|javascript:|<svg|<iframe/i)
    const el = dom(out)
    expect(el.querySelector('div.cols').getAttribute('style')).toBe('display:flex')
    expect(el.querySelector('a.btn').hasAttribute('href')).toBe(false)
    expect(el.querySelector('p').getAttribute('style')).toBe('color:red')
  })

  it('without keepLooks still drops class and style', () => {
    expect(cleanCmsHtml(EVIL)).not.toMatch(/class=|style=/)
  })
})
