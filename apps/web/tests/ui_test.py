import asyncio, sys, json
from playwright.async_api import async_playwright
MOCK = open('tests/mock-supabase.js').read()
errors=[]
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        ctx = await b.new_context(viewport={'width':390,'height':844}, device_scale_factor=2, has_touch=True, service_workers='block')
        page = await ctx.new_page()
        page.on('pageerror', lambda e: errors.append('pageerror: '+str(e)))
        page.on('console', lambda m: errors.append('console: '+m.text) if m.type=='error' else None)
        await page.route('**/esm.sh/**', lambda r: r.fulfill(body=MOCK, content_type='text/javascript'))
        await page.route('**/fonts.g*', lambda r: r.abort())
        await page.goto('http://localhost:5199/')
        await page.wait_for_selector('text=en construcción')
        await page.screenshot(path='/tmp/s1_public.png')
        # login
        await page.goto('http://localhost:5199/#/login')
        await page.fill('input[name=email]','dailin@test.dev')
        await page.click('[data-mode=pw]')
        await page.fill('input[name=password]','mala'); await page.click('#go')
        await page.wait_for_selector('text=Invalid login')
        await page.fill('input[name=password]','ok'); await page.click('#go')
        await page.wait_for_selector('text=Aún no hay datos')
        await page.screenshot(path='/tmp/s2_overview.png')
        # brand CRUD
        await page.goto('http://localhost:5199/#/app/brands')
        await page.wait_for_selector('text=Aún no hay marcas')
        await page.click('#add'); await page.fill('#f_name','Marca Real X'); await page.select_option('#f_stage','active')
        await page.screenshot(path='/tmp/s3_sheet.png')
        await page.click('button[type=submit]')
        await page.wait_for_selector('.item:has-text("Marca Real X")')
        await page.screenshot(path='/tmp/s4_brands.png')
        # editar
        await page.click('.item'); await page.fill('#f_name','Marca Real Y'); await page.click('button[type=submit]')
        await page.wait_for_selector('.item:has-text("Marca Real Y")')
        # filtro por estado
        await page.click('[data-chip=prospect]'); await page.wait_for_selector('text=Sin resultados')
        await page.click('[data-chip=""]')
        # contactos de la marca
        await page.click('.item'); await page.click('text=Contactos')
        await page.wait_for_selector('text=Sin contactos')
        await page.click('#add'); await page.fill('#f_full_name','Ana Pérez'); await page.click('button[type=submit]')
        await page.wait_for_selector('.item:has-text("Ana Pérez")')
        # transacciones
        await page.goto('http://localhost:5199/#/app/transactions')
        await page.wait_for_selector('text=Sin movimientos')
        await page.click('#add'); await page.fill('#f_amount','150'); await page.fill('#f_description','Pago campaña'); await page.click('button[type=submit]')
        await page.wait_for_selector('.sum:has-text("Cobrado")')
        txt = await page.inner_text('.sumrow'); print('FIN', txt.replace('\n',' '))
        await page.screenshot(path='/tmp/s5_fin.png')
        # ideas -> guion -> teleprompter
        await page.goto('http://localhost:5199/#/app/content_ideas')
        await page.click('#add'); await page.fill('#f_title','Rutina de mañana'); await page.click('button[type=submit]')
        await page.wait_for_selector('.item:has-text("Rutina de mañana")')
        await page.goto('http://localhost:5199/#/app/scripts')
        await page.click('#add'); await page.fill('#f_title','Guion 1'); await page.fill('#f_body','hola '*200); await page.click('button[type=submit]')
        await page.wait_for_selector('.item:has-text("Guion 1")')
        await page.click('.item'); await page.click('text=Abrir en teleprompter')
        await page.wait_for_selector('.tp'); await page.click('#pp'); await page.wait_for_timeout(1200)
        st = await page.evaluate('document.querySelector("#txt").scrollTop'); print('TP scrollTop', st)
        await page.screenshot(path='/tmp/s6_tp.png')
        await page.click("#x")
        # calendario
        await page.goto('http://localhost:5199/#/app/calendar_items')
        await page.wait_for_selector('.cal'); await page.click('#add'); await page.fill('#f_title','Rodaje'); await page.click('button[type=submit]')
        await page.wait_for_selector('.item:has-text("Rodaje")')
        await page.screenshot(path='/tmp/s7_cal.png')
        # tarifas
        await page.goto('http://localhost:5199/#/app/rates')
        await page.fill('#base','100'); await page.fill('#n','3'); await page.fill('#usage','20')
        print('RATE', await page.inner_text('#tot'))
        await page.click('button[type=submit]'); await page.wait_for_selector('.item')
        # overview con datos
        await page.goto('http://localhost:5199/#/app')
        await page.wait_for_selector('.tile'); await page.wait_for_timeout(300)
        await page.screenshot(path='/tmp/s8_overview_data.png')
        # portfolio publicar
        await page.goto('http://localhost:5199/#/app/portfolio')
        await page.fill('input[name=display_name]','Dailin'); await page.fill('input[name=headline]','Contenido UGC auténtico')
        await page.check('input[name=is_published]'); await page.click('button[type=submit]'); await page.wait_for_selector('text=Portfolio guardado')
        await page.goto('http://localhost:5199/#/'); await page.wait_for_selector('text=Contenido UGC auténtico')
        await page.screenshot(path='/tmp/s9_public.png')
        # iPad / desktop
        await page.set_viewport_size({'width':1180,'height':820})
        await page.goto('http://localhost:5199/#/app'); await page.wait_for_selector('.side'); await page.wait_for_timeout(300)
        await page.screenshot(path='/tmp/s10_ipad.png')
        # sesión fuera
        await page.goto('http://localhost:5199/#/app/settings'); await page.click('#out'); await page.wait_for_selector('#go')
        await b.close()
    print('ERRORES:', errors if errors else 'ninguno')
asyncio.run(main())
