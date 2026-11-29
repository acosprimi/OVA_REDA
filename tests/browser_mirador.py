"""Prueba de recorrido con entradas del navegador. El estado del juego solo se lee.
Requiere Python + Playwright y Chrome. Iniciar Vite en localhost:4317.
"""
import argparse
import json
import atexit
import socket
import subprocess
import time
from urllib.request import urlopen
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'evidence'
parser = argparse.ArgumentParser()
parser.add_argument('mode', choices=['desktop', 'touch', 'low', 'release'])
parser.add_argument('--url', help='Servidor local ya iniciado')
args = parser.parse_args()
mode = args.mode
touch = mode == 'touch'
if not args.url:
    with socket.socket() as sock:
        sock.bind(('127.0.0.1', 0))
        port = sock.getsockname()[1]
    command = ['node', 'node_modules/vite/bin/vite.js']
    if mode in ['low','release']: command.append('preview')
    server = subprocess.Popen(command + ['--host','127.0.0.1','--port',str(port),'--strictPort'], cwd=ROOT)
    atexit.register(server.terminate)
    args.url = f'http://127.0.0.1:{port}'
    for _ in range(100):
        try:
            with urlopen(args.url,timeout=1): break
        except OSError: time.sleep(.15)
print('Iniciando Chrome',mode,args.url,flush=True)
with sync_playwright() as pw:
    browser = pw.chromium.launch(channel='chrome', headless=True, args=['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--autoplay-policy=no-user-gesture-required'])
    context = browser.new_context(viewport={'width': 844 if touch else 1024, 'height': 470 if touch else 640}, has_touch=touch, is_mobile=touch, device_scale_factor=1)
    page = context.new_page()
    page.set_default_timeout(60000)
    log = []
    errors = []
    context.on('response',lambda r: print('HTTP',r.status,r.url,flush=True) if r.status>=400 else None)
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.on('console', lambda msg: print('console:',msg.text,flush=True) if msg.type == 'error' else None)
    context.on('request', lambda request: log.append(request.url))
    page.add_init_script("""window.webglAttempts=0;
      const original=HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext=function(type,...rest){
        if(type.includes('webgl')) window.webglAttempts++;
        return original.call(this,type,...rest);
      };""")
    page.goto(args.url + ('/?debug=1' if mode == 'release' else '')); print('Portada cargada', flush=True)
    def shot(name):
        page.screenshot(path=OUT / (mode+'-'+name+'.png'), timeout=90000)
    if mode == 'low':
        page.get_by_role('button', name='Bajo · Modo accesible 2D').click()
        page.get_by_role('button', name='Diagnóstico inicial', exact=False).click()
        page.get_by_text('Terminal de diagnóstico · punto de partida', exact=True).wait_for()
        shot('diagnostico')
        assert page.evaluate('webglAttempts') == 0
        page.evaluate("() => navigator.serviceWorker.ready.then(() => true)")
        page.wait_for_function("Boolean(navigator.serviceWorker.controller)")
        print('Caché antes de desconectar',page.evaluate("async()=>Promise.all((await caches.keys()).map(async k=>[k,(await (await caches.open(k)).keys()).map(r=>r.url)]))"),flush=True)
        context.set_offline(True)
        page.reload()
        page.get_by_role('button',name='Bajo · Modo accesible 2D').click()
        page.get_by_role('button',name='Diagnóstico inicial',exact=False).click()
        page.get_by_text('Terminal de diagnóstico · punto de partida',exact=True).wait_for()
        assert page.evaluate('webglAttempts') == 0
        assert not any(any(term in url.lower() for term in ['three','/game-', '.glb','miradornature','pedestrian']) for url in log), log
        (OUT/'low-network.json').write_text(json.dumps({'webgl':0,'offline_reload':True,'requests':log}, indent=2))
    elif mode == 'release':
        page.get_by_role('button',name='Configuración').click()
        page.get_by_role('button',name='Alto',exact=True).click()
        page.get_by_role('button',name='Cerrar',exact=True).first.click()
        page.get_by_role('button',name='Iniciar aventura').click()
        page.get_by_role('button',name='Omitir introducción (Esc)').click(timeout=120000)
        page.wait_for_function("window.__sq?.game.engine.scene.getObjectByName('Orilla de Quaternius')")
        assert page.evaluate("__sq.game.ch.footL.name==='footL' && __sq.game.expedition==='pedestrian'")
        assert any('ribera-' in url and '.glb' in url for url in log)
        # Fixture aislada en la partida de desarrollo para verificar los dos clips del trazador.
        page.evaluate("""() => {
          const {game:g,getState} = __sq;
          g.travelTo(3);
          window.traceStart = g.pos.clone();
          window.tracePoses = new Set();
          const original = g.ch.pose.bind(g.ch);
          g.ch.pose = (pose,...args) => {tracePoses.add(pose); return original(pose,...args)};
          g.startLabRide();
        }""")
        page.wait_for_function("tracePoses.has('board') && tracePoses.has('sit')")
        assert page.evaluate("__sq.game.ch.root.parent===__sq.game.ride.obj")
        page.evaluate("__sq.game.endRide()")
        assert page.evaluate("__sq.game.pos.distanceTo(traceStart)<0.01 && __sq.getState().progress.station===3")
        page.evaluate("__sq.game.travelTo(5); __sq.game.board()")
        assert page.evaluate("__sq.getState().mode==='walking'")
    else:
        # Selección de perfil por la misma interfaz de configuración que usa el estudiante.
        page.get_by_role('button', name='Configuración').click()
        page.get_by_role('button', name='Medio' if touch else 'Alto', exact=True).click()
        close = page.get_by_role('button',name='Cerrar',exact=True)
        if close.count(): close.first.click()
        else: page.get_by_role('button', name='Volver',exact=True).first.click()
        page.get_by_role('button', name='Iniciar aventura').click()
        page.get_by_role('button',name='Omitir introducción (Esc)').wait_for(timeout=120000)
        page.evaluate("""async () => {
          const session = await import('/src/game/session.ts');
          const state = await import('/src/core/state.ts');
          window.observeQuest = () => {
            const g = session.game, s = state.getState();
            return {x:g.pos.x,y:g.pos.y,z:g.pos.z,yaw:g.rig.yaw,mode:s.mode,panel:s.panel,
              discoveries:s.progress.discoveries, clip:g.ch.footL.name, quality:g.q.id,
              nature:!!g.engine.scene.getObjectByName('Orilla de Quaternius')};
          };
        }""")
        if touch: page.get_by_role('button',name='Omitir introducción (Esc)').tap()
        else:
            page.wait_for_function('observeQuest().nature')
            shot('intro')
        page.wait_for_function("observeQuest().mode === 'walking'",timeout=180000)
        assert page.evaluate('observeQuest().clip')=='footL'
        shot('mirador')
        dismiss = page.get_by_role('button',name='Omitir tutorial')
        if dismiss.is_visible(): (dismiss.tap if touch else dismiss.click)()
        cdp=context.new_cdp_session(page)
        def finger(kind,points):
            cdp.send('Input.dispatchTouchEvent', {'type':kind,'touchPoints':[{'x':x,'y':y,'id':1} for x,y in points]})
        if touch:
            # Deslizar para girar la cámara y regresar a la dirección inicial.
            yaw=page.evaluate('observeQuest().yaw')
            for start,end in [(420,463),(463,420)]:
                finger('touchStart',[(start,240)]);finger('touchMove',[(end,240)]);finger('touchEnd',[])
                page.wait_for_timeout(180)
                if start==420: assert abs(page.evaluate('observeQuest().yaw')-yaw)>0.1
            stick=page.get_by_role('application',name='Joystick de movimiento').bounding_box()
            assert stick
        else:
            canvas=page.locator('canvas[aria-label]')
            assert canvas.count()==1
            yaw=page.evaluate('observeQuest().yaw')
            page.mouse.move(515,315);page.mouse.down();page.mouse.move(555,315,steps=3);page.mouse.up()
            page.wait_for_function('yaw=>Math.abs(observeQuest().yaw-yaw)>.04',arg=yaw)
            page.mouse.down();page.mouse.move(515,315,steps=3);page.mouse.up()
            page.wait_for_function('yaw=>Math.abs(observeQuest().yaw-yaw)<.015',arg=yaw)
        route=[]
        def walk(axis,target,run=False):
            state=page.evaluate('observeQuest()')
            delta=target-state[axis]
            if abs(delta)<0.25: return
            sign=1 if delta>0 else -1
            key=({'x':('a','d'),'z':('w','s')}[axis])[int(sign>0)]
            if touch:
                if run: page.get_by_role('button',name='Correr',exact=True).tap()
                cx,cy=stick['x']+stick['width']/2,stick['y']+stick['height']/2
                finger('touchStart',[(cx,cy)])
                finger('touchMove',[(cx+(sign*65 if axis=='x' else 0),cy+(sign*65 if axis=='z' else 0))])
            else:
                if run: page.keyboard.down('Shift')
                page.keyboard.down(key)
            try:
                page.wait_for_function("([axis,target,sign]) => (observeQuest()[axis]-target)*sign >= 0",
                    arg=[axis,target-sign*(0.78 if run else 0.38),sign],polling='raf',timeout=100000)
            except Exception:
                print('blocked:',axis,target,page.evaluate('observeQuest()'),flush=True)
                shot('interrupcion')
                raise
            finally:
                if touch:
                    finger('touchEnd',[])
                    if run: page.get_by_role('button',name='Correr',exact=True).tap()
                else:
                    page.keyboard.up(key)
                    if run: page.keyboard.up('Shift')
            page.wait_for_timeout(550)
            state=page.evaluate('observeQuest()');route.append(state)
            print('walk',axis,target,state,flush=True)
        def use():
            if touch: page.get_by_role('button',name='Usar',exact=True).tap()
            else: page.keyboard.press('e')
        walk('x',-84);walk('z',-18.7)
        use();page.wait_for_function("observeQuest().discoveries.includes('registros')")
        page.wait_for_timeout(6500)
        use()
        assert page.evaluate("observeQuest().discoveries.filter(d=>d==='registros').length")==1
        shot('instrumento')
        walk('z',-16.25);walk('x',-60.25,True)
        walk('z',0);assert abs(page.evaluate('observeQuest().y')-2.1)<0.06
        shot('puente')
        walk('z',10.7);walk('x',-20,True);walk('z',7.8);walk('x',-7);walk('z',9.1)
        use();page.wait_for_function("observeQuest().panel==='s1_diag'")
        shot('diagnostico')
        assert page.evaluate("JSON.parse(localStorage.getItem('sinuquest.v1')).discoveries.filter(d=>d==='registros').length")==1
        (OUT/(mode+'-recorrido.json')).write_text(json.dumps(route,indent=2))
    assert not errors, errors
    print('OK',mode, browser.version,flush=True)
    browser.close()
