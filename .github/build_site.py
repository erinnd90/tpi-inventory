#!/usr/bin/env python3
"""Builds the published site: the live app at the top and the test copy under test/.

Usage: build_site.py LIVE_DIR OUT_DIR [--test TEST_DIR --label TEXT] [--keep-test OLD_SITE_DIR]

The live app is copied as is. The test copy is the same app with a few changes so it can sit
next to the live app on the same address without getting in its way:
  * it talks to the test server named in .github/test-site.json (or to the live server, with a
    "live data" warning, while no test server is set);
  * everything it remembers on the phone (sign-in, drafts, settings) is kept apart from the live app;
  * phone alerts are turned off, so it can't take over the live app's alerts on the same phone;
  * it installs as its own "tpiOS Test" app and shows an orange TEST tag at the top.
"""
import argparse, json, os, re, shutil, sys


def js(v):
    """JSON that is safe inside a <script> tag."""
    return json.dumps(v).replace('<', '\\u003c').replace('>', '\\u003e').replace('&', '\\u0026')

SKIP = {'.git', '.github', 'test'}


def copy_app(src, dst):
    os.makedirs(dst, exist_ok=True)
    for name in os.listdir(src):
        if name in SKIP:
            continue
        s, d = os.path.join(src, name), os.path.join(dst, name)
        if os.path.isdir(s):
            shutil.copytree(s, d)
        else:
            shutil.copy2(s, d)


def patch_test(test_dir, base_path, cfg, label):
    live_api = None
    api = (cfg.get('api') or '').strip()
    idx = os.path.join(test_dir, 'index.html')
    with open(idx, encoding='utf-8') as f:
        page = f.read()

    m = re.search(r"const API_URL='([^']*)';", page)
    if not m:
        sys.exit('build_site: could not find API_URL in the test copy of index.html')
    live_api = m.group(1)
    test_data = bool(api) and api != live_api
    page = page.replace(m.group(0), 'const API_URL=' + js(api if test_data else live_api) + ';', 1)

    # phone alerts off (same Firebase app + same web address would swap the live app's alert token)
    if 'const pushOK=()=>' in page:
        page = page.replace('const pushOK=()=>', 'const pushOK=()=>false&&', 1)
    else:
        print('build_site: warning, pushOK not found; alerts not turned off in the test copy', file=sys.stderr)

    page = re.sub(r'<title>[^<]*</title>', '<title>tpiOS Test</title>', page, count=1)
    page = re.sub(r'(<meta name="apple-mobile-web-app-title" content=")[^"]*(")', r'\1tpiOS Test\2', page, count=1)

    tag = 'TEST' + (' · ' + label if label else '') + ('' if test_data else ' · LIVE DATA')
    head = (
        '<meta name="robots" content="noindex">\n'
        '<script>/* tpiOS test copy */(function(){\n'
        ' var P="tpitest:",S=Storage.prototype,g=S.getItem,s=S.setItem,r=S.removeItem;\n'
        ' S.getItem=function(k){return g.call(this,P+k)};\n'
        ' S.setItem=function(k,v){return s.call(this,P+k,v)};\n'
        ' S.removeItem=function(k){return r.call(this,P+k)};\n'
        ' window.TPI_TEST=' + js({'label': label, 'testData': test_data}) + ';\n'
        ' document.addEventListener("DOMContentLoaded",function(){var b=document.createElement("div");b.id="tpiTestTag";\n'
        '  b.textContent=' + js(tag) + ';document.body.appendChild(b)});\n'
        '})();</script>\n'
        '<style>#tpiTestTag{position:fixed;z-index:2147483647;top:calc(env(safe-area-inset-top,0px) + 2px);left:50%;'
        'transform:translateX(-50%);max-width:70vw;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;'
        'background:' + ('#e76f29' if test_data else '#c62828') + ';color:#fff;font:700 11px/1 Raleway,system-ui,sans-serif;'
        'letter-spacing:.04em;padding:4px 10px;border-radius:999px;box-shadow:0 2px 6px rgba(0,0,0,.35);'
        'pointer-events:none;opacity:.92}</style>\n'
    )
    # right after <meta charset> (it must stay near the top), before any of the app's own scripts
    page, n = re.subn(r'(<meta charset=[^>]*>)', lambda mm: mm.group(1) + '\n' + head, page, count=1)
    if not n:
        page, n = re.subn(r'(<head[^>]*>)', lambda mm: mm.group(1) + '\n<meta charset="utf-8">\n' + head, page, count=1)
    if not n:
        sys.exit('build_site: no <head> in the test copy of index.html')
    first_script = page.find('<script')
    if first_script < page.find('/* tpiOS test copy */') - 8:
        sys.exit('build_site: an app script runs before the test copy setup')
    with open(idx, 'w', encoding='utf-8') as f:
        f.write(page)

    man = os.path.join(test_dir, 'manifest.webmanifest')
    if os.path.exists(man):
        with open(man, encoding='utf-8') as f:
            mj = json.load(f)
        scope = base_path + 'test/'
        mj.update({'name': 'tpiOS Test', 'short_name': 'tpiOS Test', 'id': scope, 'start_url': scope, 'scope': scope})
        with open(man, 'w', encoding='utf-8') as f:
            json.dump(mj, f, indent=2, ensure_ascii=False)
            f.write('\n')
    return test_data


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('live')
    ap.add_argument('out')
    ap.add_argument('--test')
    ap.add_argument('--label', default='')
    ap.add_argument('--keep-test')
    ap.add_argument('--config', default='')
    ap.add_argument('--base-path', default='/tpi-inventory/')
    a = ap.parse_args()

    if os.path.exists(a.out):
        shutil.rmtree(a.out)
    copy_app(a.live, a.out)
    open(os.path.join(a.out, '.nojekyll'), 'w').close()

    test_out = os.path.join(a.out, 'test')
    if a.test:
        cfg = {}
        if a.config and os.path.exists(a.config):
            with open(a.config, encoding='utf-8') as f:
                cfg = json.load(f)
        copy_app(a.test, test_out)
        test_data = patch_test(test_out, a.base_path, cfg, a.label)
        with open(os.path.join(test_out, 'test-info.json'), 'w', encoding='utf-8') as f:
            json.dump({'label': a.label, 'testData': test_data}, f)
        print('build_site: test copy =', a.label or '(main)', '| data:', 'test server' if test_data else 'LIVE server')
    elif a.keep_test and os.path.isdir(os.path.join(a.keep_test, 'test')):
        shutil.copytree(os.path.join(a.keep_test, 'test'), test_out)
        print('build_site: kept the test copy that was already published')
    else:
        print('build_site: no test copy')


if __name__ == '__main__':
    main()
