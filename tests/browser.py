"""Exercise the actual standalone app in Chrome without network access."""
import json
import re
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

root = Path(__file__).resolve().parents[1]
expected = json.loads((root/'examples/result.json').read_text(encoding='utf-8'))
with sync_playwright() as pw:
    browser = pw.chromium.launch(channel='chrome', headless=True)
    p = browser.new_page(offline=True)
    p.set_default_timeout(6500)
    errors = []
    p.on('pageerror', lambda e: errors.append(str(e)))
    p.on('request', lambda r: errors.append(r.url) if r.url.startswith(('http:', 'https:')) else None)
    p.goto((root/'docs/index.html').as_uri())
    rows = p.locator('#rows tr')
    for width in (320, 390, 768, 1150):
        p.set_viewport_size({'width':width, 'height':850})
        assert p.evaluate('document.documentElement.scrollWidth <= innerWidth'), width
    assert rows.count() == 5
    p.fill('#search', 'sample_rate')
    assert rows.count() == 1
    with p.expect_download() as export:
        p.click('#save')
    assert json.loads(export.value.path().read_text(encoding='utf-8')) == expected
    for i, count in enumerate([5, 1, 2, 0]):
        p.locator('#samples button').nth(i).click()
        assert rows.count() == count
        if i == 1:
            assert 'Absent' in rows.inner_text()
        if i == 2:
            assert p.locator('.Layout').count() == 2
    assert 'Compared fields match' in p.inner_text('#hint')
    p.click('summary')
    expect(p.locator("#input0")).to_have_value("")
    for i in (0, 1):
        p.locator('input[type=file]').nth(i).set_input_files(root/f'examples/input-{i+1}.txt')
        expect(p.locator(f"#input{i}")).to_have_value(re.compile("streams"))
    p.click('#run')
    assert rows.count()==5 and p.is_visible('#result')
    p.click('summary')
    p.fill('#input0', 'invalid')
    p.click('#run')
    assert p.is_visible('#alert') and p.is_hidden('#result')
    for i in (0, 1):
        p.fill(f'#input{i}',json.dumps({'streams':[{'codec_type':'audio','codec_name':'aac'}]}))
    p.click('#run')
    assert 'Incomplete reports' in p.inner_text('#hint')
    p.click('summary')
    p.fill('#input0',json.dumps({'streams':[{'codec_type':'audio','codec_name':'<img src=x>'}]*43}))
    p.click('#run')
    assert p.locator('img').count()==0 and rows.count()==40
    p.click('#next')
    assert rows.count()==3
    p.locator('#samples button').nth(2).click()
    p.click('summary')
    expect(p.locator("#input0")).to_have_value(re.compile("<img"))
    assert not errors, errors
    browser.close()
    print('Offline Chrome passed demo, report import, validation, pagination, export and layout checks.')
