import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from runner import launch
from snaps import site, sync_playwright


def test(page, screenshots):
    errors, textures = [], []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.on('request', lambda request: textures.append(request.url.rsplit('/', 1)[-1])
            if '/solarmaps/' in request.url else None)
    page.add_init_script('''
        window.orbitHost = true;
        window.orbitMac = true;
        window.focusDraws = 0;
        const drawArrays = WebGL2RenderingContext.prototype.drawArrays;
        WebGL2RenderingContext.prototype.drawArrays = function (...args) {
            if (this.canvas.classList.contains('focusPlanetCanvas')) {
                window.focusDraws++;
                window.focusContext = this;
            }
            return drawArrays.apply(this, args);
        };
    ''')
    page.goto(site())
    page.evaluate('orbitReady')
    page.evaluate('(' + Path('tests/fixture.js').read_text() + ')()')
    page.locator('nav [data-id=focus]').click()
    assert page.locator('.focusPlanetCanvas').count() == 0
    assert not textures

    page.locator('#focusTask').select_option('demo0')
    canvas = page.locator('.focusPlanetActive .focusPlanetCanvas')
    canvas.wait_for()
    assert textures == ['2k_earth_daymap.jpg', '2k_earth_clouds.jpg'], textures
    assert canvas.get_attribute('data-detail') == '2048'
    assert page.locator('.focusPlanetIdentity').inner_text().splitlines() == ['Trái Đất', 'Công việc']
    assert 600 <= canvas.evaluate('node => node.width') <= 1040
    assert page.locator('#clock').inner_text() == '25:00'
    assert page.locator('.landscape .worldName').is_visible()
    assert page.evaluate('matchMedia("(prefers-reduced-motion: reduce)").matches')
    draws = page.evaluate('focusDraws')
    page.wait_for_timeout(160)
    assert page.evaluate('focusDraws') == draws
    if screenshots:
        page.screenshot(path=screenshots / 'scene-earth.jpg', type='jpeg', quality=90, scale='css')

    page.emulate_media(reduced_motion='no-preference')
    page.wait_for_function('count => focusDraws >= count + 2', arg=draws)
    page.locator('.launch [data-a=start]').click()
    page.locator('[data-a=pause]').click()
    page.locator('[data-a=pause][aria-label="Tiếp tục"]').wait_for()
    page.wait_for_timeout(150)
    draws = page.evaluate('focusDraws')
    page.wait_for_timeout(160)
    assert page.evaluate('focusDraws') == draws
    assert len(textures) == 2, textures
    page.locator('[data-a=pause]').click()
    page.wait_for_function('count => focusDraws >= count + 2', arg=draws)
    page.evaluate('''
        Object.defineProperty(document, 'hidden', {value: true, configurable: true});
        document.dispatchEvent(new Event('visibilitychange'));
    ''')
    draws = page.evaluate('focusDraws')
    page.wait_for_timeout(160)
    assert page.evaluate('focusDraws') == draws
    page.evaluate('delete document.hidden; document.dispatchEvent(new Event("visibilitychange"))')
    page.wait_for_function('count => focusDraws >= count + 2', arg=draws)

    page.emulate_media(reduced_motion='reduce')
    page.evaluate('endTimer(false)')
    page.wait_for_function('focusContext.isContextLost()')
    assert page.locator('.focusPlanetCanvas').count() == 0
    page.locator('#toast [data-a=dismiss]').click()
    page.locator('#focusTask').select_option('demo3')
    canvas.wait_for()
    assert page.locator('.focusPlanetRinged').get_attribute('data-body') == '5'
    assert textures[-2:] == ['2k_saturn.jpg', '2k_saturn_ring_alpha.png'], textures
    if screenshots:
        page.screenshot(path=screenshots / 'scene-saturn.jpg', type='jpeg', quality=90, scale='css')

    for width, height in [(780, 570), (390, 740)]:
        page.set_viewport_size({'width': width, 'height': height})
        assert page.evaluate('document.documentElement.scrollWidth === innerWidth')
        assert page.locator('#focusTask').is_visible()
        if screenshots:
            page.screenshot(path=screenshots / f'scene-saturn-{width}.jpg', type='jpeg', quality=90, scale='css')

    page.evaluate('D.settings.focusPlanet = false; render()')
    assert page.locator('.focusPlanetCanvas').count() == 0
    assert page.locator('.immersion > .sky').is_visible()
    page.evaluate('D.settings.focusPlanet = true; project(task(S.focusId).project).archived = true; render()')
    assert page.locator('.focusPlanetCanvas').count() == 0
    page.evaluate('''()=>{
      D.projects[1].solarSlot=7;
      window.orbitVisibility(true);
    }''')
    before=page.evaluate('focusDraws')
    page.locator('#focusTask').select_option('demo2')
    page.locator('.focusPlanetActive .focusPlanetCanvas').wait_for()
    page.wait_for_timeout(200)
    assert page.evaluate('focusDraws')==before+1
    assert page.locator('.focusPlanetIdentity span').inner_text()=='Sao Hải Vương'
    assert not page.evaluate('!!D.timer')
    page.evaluate('window.orbitVisibility(false)')
    page.wait_for_function('n=>focusDraws>n+1',arg=before)
    page.locator('#focusTask').select_option('')
    page.locator('.focusPlanetArt').wait_for(state='detached')
    page.route('**/2k_earth_daymap.jpg', lambda route: route.abort())
    with page.expect_event('requestfailed', predicate=lambda request: request.url.endswith('2k_earth_daymap.jpg')):
        page.locator('#focusTask').select_option('demo0')
    page.locator('.focusPlanetArt').wait_for(state='detached')
    assert page.locator('.immersion > .sky').is_visible()
    assert page.locator('.launch [data-a=start]').is_visible()
    assert not errors, errors


if __name__ == '__main__':
    out = Path(sys.argv[1]) if len(sys.argv) > 1 else None
    with sync_playwright() as playwright:
        browser = launch(playwright)
        page = browser.new_page(viewport={'width': 1291, 'height': 910}, device_scale_factor=2,
                                reduced_motion='reduce', locale='vi-VN')
        test(page, out)
        browser.close()
    print('Focus scene passed')
