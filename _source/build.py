"""Turn the Design canvas artboards into a static website for GitHub Pages.

The lead-form endpoint (e.g. a Formspree form URL) is read from the
LEAD_FORM_URL environment variable; with none set, forms ask people to call.
"""
import os, re, shutil, pathlib, json

SRC = pathlib.Path('/home/claude/site/project')
OUT = pathlib.Path('/home/claude/web')
LOGO = '/_blob/7aec69347970fd6b7cff32cc16cd4e16'
HEAD = '/_blob/e75482381022d3b5b3de3ccfb8579d44'
FORM_ENDPOINT = os.environ.get('LEAD_FORM_URL', '')


def split(src):
    helmet = re.search(r'<helmet>(.*?)</helmet>', src, re.S).group(1)
    body = re.search(r'</helmet>(.*?)</x-dc>', src, re.S).group(1)
    return helmet, body


def common(html):
    html = html.replace(LOGO, '/assets/logo.png').replace(HEAD, '/assets/headshot.jpg')
    html = html.replace('href="Legal.dc.html"', 'href="/legal.html"').replace('href="Main.dc.html"', 'href="/"')
    return html


HEAD_TMPL = '''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{title}</title>
<meta name="description" content="{desc}">
<link rel="canonical" href="https://brahmsells.com{path}">
<link rel="icon" type="image/png" href="/assets/logo.png">
<link rel="apple-touch-icon" href="/assets/logo.png">
<meta name="theme-color" content="#2B1F17">
<meta property="og:type" content="website">
<meta property="og:title" content="{title}">
<meta property="og:description" content="{desc}">
<meta property="og:url" content="https://brahmsells.com{path}">
<meta property="og:image" content="https://brahmsells.com/assets/headshot.jpg">
{extra}
{helmet}
<style>[hidden]{{display:none !important}}</style>
</head>
<body>
'''

SCHEMA = {
    "@context": "https://schema.org", "@type": "RealEstateAgent",
    "name": "Brahm Josan, LPT Realty", "url": "https://brahmsells.com",
    "image": "https://brahmsells.com/assets/headshot.jpg", "telephone": "+1-587-987-0803",
    "areaServed": "Greater Edmonton, Alberta",
    "parentOrganization": {"@type": "Organization", "name": "LPT Realty"},
    "sameAs": ["https://instagram.com/brahmsells", "https://tiktok.com/@brahmsells",
               "https://facebook.com/brahmsells", "https://x.com/brahmsells"]
}

DEFAULTS = {'price': 550000, 'down': 10, 'rate': 4.5, 'years': 25, 'rent': 2600, 'costs': 25}

JS = r'''<script>
(function(){
var ENDPOINT='%ENDPOINT%';
var money=function(n){return new Intl.NumberFormat('en-CA',{style:'currency',currency:'CAD',maximumFractionDigits:0}).format(n)};
var s={price:550000,down:10,rate:4.5,years:25,rent:2600,costs:25};
function set(k,v){document.querySelectorAll('[data-v="'+k+'"]').forEach(function(e){e.textContent=v})}
function calc(){
 var price=+s.price,down=+s.down,years=+s.years;
 var minAmt=price<=500000?price*0.05:(price<1500000?25000+(price-500000)*0.1:price*0.2);
 var minPct=Math.ceil(minAmt/price*1000)/10;
 var downAmt=price*down/100,base=price-downAmt;
 var prem=down>=20?0:down>=15?0.028:down>=10?0.031:0.04;
 var cmhc=base*prem,loan=base+cmhc;
 var r=Math.pow(1+(+s.rate)/200,1/6)-1,n=years*12;
 var pay=r>0?loan*r/(1-Math.pow(1+r,-n)):loan/n;
 var rent=+s.rent,costs=+s.costs,noi=rent*12*(1-costs/100),cash=rent*(1-costs/100)-pay;
 set('priceText',money(price));set('downText',down+'%');set('rateText',(+s.rate).toFixed(2)+'%');
 set('downAmountText',money(downAmt));set('cmhcText',cmhc?money(cmhc):'None');set('loanText',money(loan));set('paymentText',money(pay));
 set('rentText',money(rent));set('costsText',costs+'% of rent');
 set('cashText',(cash<0?'\u2212':'+')+money(Math.abs(cash)));set('capText',(noi/price*100).toFixed(1)+'%');set('yieldText',(rent*12/price*100).toFixed(1)+'%');
 set('minNote','The minimum down payment at this price is about '+minPct+'% ('+money(minAmt)+').');
 document.querySelectorAll('[data-if="tooLow"]').forEach(function(e){e.hidden=!(down<minPct)});
}
document.querySelectorAll('[data-k]').forEach(function(el){el.value=s[el.dataset.k];['input','change'].forEach(function(ev){el.addEventListener(ev,function(){s[el.dataset.k]=el.value;calc()})})});
calc();

var veil=document.querySelector('[data-if="popOpen"]'),pf=document.querySelector('[data-if="popForm"]'),pd=document.querySelector('[data-if="popDone"]');
var extra={};
function seen(){try{localStorage.setItem('bsPopSeen','1')}catch(e){}}
function openPop(){if(!veil)return;pf.hidden=false;pd.hidden=true;veil.hidden=false;var f=veil.querySelector('input');if(f)f.focus()}
function closePop(){seen();if(veil)veil.hidden=true}
var was=false;try{was=localStorage.getItem('bsPopSeen')==='1'}catch(e){}
if(!was)setTimeout(function(){if(veil&&veil.hidden)openPop()},9000);
document.addEventListener('keydown',function(e){if(e.key==='Escape'&&veil&&!veil.hidden)closePop()});
document.querySelectorAll('[data-act="closePop"]').forEach(function(b){b.addEventListener('click',closePop)});
document.querySelectorAll('[data-act="openPop"]').forEach(function(b){b.addEventListener('click',function(e){
 e.preventDefault();var form=b.closest('form');extra={};
 if(form)form.querySelectorAll('input').forEach(function(i){if(i.value)extra[lbl(i)]=i.value});
 openPop()})});

function lbl(el){var l=el.closest('label');if(!l)return el.name||el.type;var c=l.cloneNode(true);c.querySelectorAll('input,select,textarea,a').forEach(function(x){x.remove()});return c.textContent.replace(/\s+/g,' ').trim()}
function collect(form){var d={};form.querySelectorAll('input,select,textarea').forEach(function(el){
 var t=lbl(el);if(el.type==='checkbox'){if(el.closest('fieldset')){if(el.checked)d['Guides']=(d['Guides']?d['Guides']+', ':'')+t}else d['Consent']=el.checked?'Yes':'No'}
 else if(el.value)d[t]=el.value});return d}
document.querySelectorAll('[data-lead]').forEach(function(btn){btn.addEventListener('click',function(){
 var form=btn.closest('form');if(!form.reportValidity())return;
 var name=btn.getAttribute('data-lead');
 if(!ENDPOINT){alert('Thanks! Please call or text Brahm at 587-987-0803 while online forms are being set up.');return}
 var data=collect(form);
 if(name==='Pop-up sign-up')Object.keys(extra).forEach(function(k){data['Home search: '+k]=extra[k]});
 data._subject='New lead from brahmsells.com: '+name;data['Form']=name;data['Page']=location.href;
 var old=btn.textContent;btn.disabled=true;btn.textContent='Sending\u2026';
 fetch(ENDPOINT,{method:'POST',headers:{'Content-Type':'application/json','Accept':'application/json'},body:JSON.stringify(data)})
 .then(function(r){if(!r.ok)throw 0}).then(function(){
   if(name==='Pop-up sign-up'){seen();pf.hidden=true;pd.hidden=false}
   else{btn.textContent='Thank you. Brahm will be in touch.';form.querySelectorAll('input,select,textarea').forEach(function(el){if(el.type!=='checkbox')el.value=''})}
 }).catch(function(){btn.disabled=false;btn.textContent=old;alert('Sorry, that didn\u2019t send. Please call or text Brahm at 587-987-0803.')});
})});
})();
</script>'''.replace('%ENDPOINT%', FORM_ENDPOINT)


def build_main():
    src = (SRC / 'Main.dc.html').read_text()
    helmet, body = split(src)
    body = common(body)
    body = re.sub(r'(<select) value="\{\{(\w+)\}\}" onChange="\{\{\w+\}\}"', r'\1 data-k="\2"', body)
    body = re.sub(r'value="\{\{(\w+)\}\}" onChange="\{\{\w+\}\}"', lambda m: f'value="{DEFAULTS[m.group(1)]}" data-k="{m.group(1)}"', body)
    body = re.sub(r'onClick="\{\{ ?(\w+) ?\}\}"', r'data-act="\1"', body)
    body = re.sub(r'<sc-if value="\{\{ ?(\w+) ?\}\}"[^>]*>', r'<div data-if="\1" hidden>', body)
    body = body.replace('</sc-if>', '</div>')
    body = re.sub(r'\{\{ ?(\w+) ?\}\}', r'<span data-v="\1"></span>', body)
    body = body.replace('data-act="sendPop"', 'data-lead="Pop-up sign-up"')
    for label, name in [('Get my free guides', 'Free guides'), ('Send my request', 'Home value request'),
                        ('Ask Brahm to call me', 'Contact form')]:
        body = re.sub(r'<button class="btn ([^"]+)" type="button"([^>]*)>' + re.escape(label) + '</button>',
                      rf'<button class="btn \1" type="button" data-lead="{name}"\2>{label}</button>', body)
    body = re.sub(r'<button class="btn btn-dark" type="button"([^>]*)>Search homes</button>',
                  r'<button class="btn btn-dark" type="button" data-act="openPop"\1>Search homes</button>', body)
    body = body.replace('type="email" ', 'type="email" required ')
    body = re.sub(r'<input type="checkbox"((?:(?!>).)*>Yes, Brahm Josan \(LPT Realty\) may email me the guides)', r'<input type="checkbox" required\1', body)
    body = re.sub(r' \[Add your story[^\]]*\]', '', body)
    body = body.replace('Live MLS® search connects here once your IDX feed is active.', 'Tell Brahm where and what budget, and he will send you matching homes.')
    body = re.sub(r'(<section id="search".*?<div style="display: grid; grid-template-columns: repeat\(auto-fit, minmax\(280px, 1fr\)\); gap: 28px">).*?(</div>\s*</section>)',
                  r'\1<div style="grid-column: 1 / -1; background: #FBF8F2; border: 1px solid #E4D9C6; padding: 48px; display: flex; flex-wrap: wrap; gap: 24px; align-items: center; justify-content: space-between"><p style="margin: 0; font-family: \'Cormorant Garamond\', Georgia, serif; font-size: 30px; line-height: 1.3; max-width: 22em">Live MLS® home search is coming to this page. Until then, tell Brahm what you want and he will send you matching homes.</p><a class="btn btn-dark" href="#contact" data-act="openPop" style="background: #2B1F17; color: #F6F0E6; padding: 16px 28px; min-height: 44px; display: inline-flex; align-items: center; font-size: 13px; letter-spacing: 0.16em; text-transform: uppercase">Send me homes</a></div>\2', body, flags=re.S)
    body = re.sub(r'(<section aria-label="Home tours".*?)<div style="display: grid; grid-template-columns: repeat\(auto-fit, minmax\(220px, 1fr\)\); gap: 20px">.*?</div>\s*(</section>)',
                  r'\1<p style="margin: 0; font-size: 17px; line-height: 1.7; color: #4A3F33">New Edmonton home tours every week on Instagram and TikTok.</p>\2', body, flags=re.S)
    extra = '<script type="application/ld+json">' + json.dumps(SCHEMA) + '</script>'
    head = HEAD_TMPL.format(title='Brahm Josan | Edmonton Real Estate | LPT Realty',
                            desc='Buy, sell or invest in Greater Edmonton with Brahm Josan, real estate associate with LPT Realty. Free buyer, seller and investor guides, home evaluations and calculators.',
                            path='/', extra=extra, helmet=helmet)
    (OUT / 'index.html').write_text(head + body + JS + '\n</body>\n</html>\n')
    return body


def build_legal():
    src = (SRC / 'Legal.dc.html').read_text()
    helmet, body = split(src)
    body = common(body)
    head = HEAD_TMPL.format(title='Terms, Privacy & Disclosures | Brahm Josan, LPT Realty',
                            desc='Terms of use, privacy policy, disclaimers and trademark notices for brahmsells.com.',
                            path='/legal.html', extra='', helmet=helmet)
    (OUT / 'legal.html').write_text(head + body + '\n</body>\n</html>\n')


if __name__ == '__main__':
    OUT.mkdir(exist_ok=True)
    for p in OUT.iterdir():
        if p.name != '.git':
            shutil.rmtree(p) if p.is_dir() else p.unlink()
    (OUT / 'assets').mkdir()
    shutil.copy('/home/claude/site/logo-gold.png', OUT / 'assets/logo.png')
    shutil.copy('/home/claude/site/headshot.jpg', OUT / 'assets/headshot.jpg')
    b = build_main()
    build_legal()
    (OUT / 'CNAME').write_text('brahmsells.com\n')
    (OUT / '.nojekyll').write_text('')
    (OUT / 'robots.txt').write_text('User-agent: *\nAllow: /\nSitemap: https://brahmsells.com/sitemap.xml\n')
    (OUT / 'sitemap.xml').write_text('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>https://brahmsells.com/</loc></url><url><loc>https://brahmsells.com/legal.html</loc></url></urlset>\n')
    print('leftovers:', sorted(set(re.findall(r'\{\{[^}]*\}\}|sc-if|_blob|\.dc\.html|\[[A-Z][a-z]+\]', b))))
    print('lead buttons:', len(re.findall('data-lead=', b)), 'openPop:', len(re.findall('data-act="openPop"', b)), 'data-k:', len(re.findall('data-k=', b)))
