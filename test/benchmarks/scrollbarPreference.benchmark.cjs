/*
 * Manual Electron UAT for #13. Start npm run dev with REMOTE_DEBUGGING_PORT=9333
 * and V8_INSPECTOR_PORT=5858. No audio/file/library mutations are performed.
 * Only appearance preferences are temporarily changed; they are restored in
 * finally. Short pages are reported as non-scrollable, never as perf passes.
 * Lyrics/menu/textarea input checks use temporary non-musical DOM fixtures.
 * Results are written to the existing ignored test/benchmarks/reports folder.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function connect(port, select) {
  const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
  const target = targets.find(select);
  assert(target, `No matching debug target on port ${port}`);
  const socket = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    socket.addEventListener('open', resolve, { once: true });
    socket.addEventListener('error', reject, { once: true });
  });
  let id = 0;
  const pending = new Map();
  socket.addEventListener('message', (event) => {
    const data = JSON.parse(event.data);
    const request = pending.get(data.id);
    if (!request) return;
    pending.delete(data.id);
    data.error ? request.reject(data.error) : request.resolve(data.result);
  });
  const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      pending.set(++id, { resolve, reject });
      socket.send(JSON.stringify({ id, method, params }));
    });
  return {
    send,
    async evaluate(expression) {
      const result = await send('Runtime.evaluate', {
        expression,
        awaitPromise: true,
        returnByValue: true
      });
      if (result.exceptionDetails)
        throw Error(result.exceptionDetails.exception?.description ?? result.exceptionDetails.text);
      return result.result.value;
    },
    close: () => socket.close()
  };
}

async function wheel(client, target, steps = 12) {
  await client.evaluate(`__scrollbarBench.startSample()`);
  for (let i = 0; i < steps; i++) {
    await client.send('Input.dispatchMouseEvent', {
      type: 'mouseWheel',
      x: target.x,
      y: target.y,
      deltaX: 0,
      deltaY: 28
    });
    await sleep(35);
  }
  await sleep(260);
  return client.evaluate(`__scrollbarBench.endSample()`);
}

async function inputChecks(client, target) {
  const beforeWheel = await client.evaluate(`__scrollbarBench.target.scrollTop = 0`);
  await wheel(client, target, 6);
  const wheelTop = await client.evaluate(`__scrollbarBench.target.scrollTop`);
  await client.evaluate(`__scrollbarBench.focusTarget()`);
  const beforeKey = await client.evaluate(`__scrollbarBench.target.scrollTop`);
  await client.send('Input.dispatchKeyEvent', {
    type: 'rawKeyDown',
    key: 'PageDown',
    code: 'PageDown',
    windowsVirtualKeyCode: 34
  });
  await client.send('Input.dispatchKeyEvent', {
    type: 'keyUp',
    key: 'PageDown',
    code: 'PageDown',
    windowsVirtualKeyCode: 34
  });
  await sleep(330);
  const keyTop = await client.evaluate(`__scrollbarBench.target.scrollTop`);
  await client.evaluate(`__scrollbarBench.target.scrollTop = 0`);
  await client.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 1 });
  try {
    const startY = target.touchY;
    await client.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [{ x: target.x, y: startY, id: 1 }]
    });
    for (let i = 1; i <= 5; i++) {
      await sleep(18);
      await client.send('Input.dispatchTouchEvent', {
        type: 'touchMove',
        touchPoints: [{ x: target.x, y: startY - i * 12, id: 1 }]
      });
    }
    await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await sleep(330);
  } finally {
    await client.send('Emulation.setTouchEmulationEnabled', { enabled: false });
  }
  const touchTop = await client.evaluate(`__scrollbarBench.target.scrollTop`);
  return {
    wheel: wheelTop > beforeWheel,
    keyboard: keyTop > beforeKey,
    touch: touchTop > 0,
    wheelTop,
    keyTop,
    touchTop
  };
}

(async () => {
  const client = await connect(
    9333,
    (t) => t.type === 'page' && t.url.startsWith('http://localhost:5173')
  );
  const report = { generatedAt: new Date().toISOString(), pages: [], fixtures: [], checks: {} };
  let original;
  try {
    original = await client.evaluate(String.raw`(async()=>{
      function find(f,p){if(!f)return;if(p(f.memoizedProps))return f.memoizedProps;return find(f.child,p)||find(f.sibling,p)}
      const root=document.getElementById('root').__noraxRenderer.root._internalRoot.current;
      const settings=await window.api.settings.getUserSettings();
      const b=globalThis.__scrollbarBench={router:find(root,p=>!!p?.router?.navigate).router,client:find(root,p=>!!p?.client?.getQueryCache).client,target:null,sample:null};
      const wait=ms=>new Promise(r=>setTimeout(r,ms));
      b.setHidden=async value=>{b.client.setQueryData(['settings','all'],old=>({...old,uiPreferences:{...old.uiPreferences,hideScrollbars:value}}));await window.api.settings.saveUserSettings({uiPreferences:{hideScrollbars:value}});await wait(100);if(document.documentElement.classList.contains('hide-scrollbars')!==value)throw Error('Preference did not reach root class')};
      b.navigate=async (to,params)=>{void b.router.navigate({to,params});for(let i=0;i<160;i++){await wait(25);if(b.router.state.status==='idle'&&b.router.state.location.pathname.replace(/\/$/,'')===to.replace(/\/$/,''))break}await wait(430)};
      b.pick=()=>{const candidates=[...document.querySelectorAll('.main-app *')].map(e=>({e,s:getComputedStyle(e),r:e.getBoundingClientRect()})).filter(({e,s,r})=>r.width>150&&r.height>100&&['auto','scroll'].includes(s.overflowY)&&e.scrollHeight>e.clientHeight+15).sort((a,b)=>b.r.width*b.r.height-a.r.width*a.r.height);b.target=candidates[0]?.e??null;return b.geometry()};
      b.geometry=()=>{const e=b.target;if(!e)return null;const r=e.getBoundingClientRect(),s=getComputedStyle(e);return {x:r.x+r.width/2,y:r.y+Math.min(r.height/2,200),touchY:r.y+Math.min(r.height-15,160),height:e.clientHeight,total:e.scrollHeight,gutter:s.scrollbarGutter,scrollbarWidth:s.scrollbarWidth,gap:e.offsetWidth-e.clientWidth-parseFloat(s.borderLeftWidth)-parseFloat(s.borderRightWidth)}};
      b.focusTarget=()=>{const e=b.target;const node=e.matches('textarea,[tabindex]')?e:[...e.querySelectorAll('a,button,textarea,[tabindex]')].find(n=>n.getClientRects().length&&!n.disabled);if(node)node.focus({preventScroll:true});else{e.tabIndex=0;e.focus({preventScroll:true})}};
      b.startSample=()=>{const sample=b.sample={active:true,previous:performance.now(),startTop:b.target.scrollTop,frames:[],tasks:[]};sample.observer=new PerformanceObserver(entries=>sample.tasks.push(...entries.getEntries().map(e=>e.duration)));sample.observer.observe({type:'longtask'});const frame=now=>{if(!sample.active)return;sample.frames.push(now-sample.previous);sample.previous=now;requestAnimationFrame(frame)};requestAnimationFrame(frame)};
      b.endSample=()=>{const s=b.sample;s.active=false;s.observer.disconnect();const sorted=[...s.frames].sort((a,b)=>a-b);return {startTop:s.startTop,endTop:b.target.scrollTop,frames:s.frames.length,p95:sorted[Math.floor(sorted.length*.95)]??0,max:Math.max(0,...s.frames),over35:s.frames.filter(v=>v>35).length,longTasks:s.tasks}};
      b.mountFixtures=()=>{const panel=document.createElement('div');panel.id='task13-scroll-fixtures';Object.assign(panel.style,{position:'fixed',left:'320px',top:'70px',width:'460px',padding:'12px',background:'#eee',color:'#111',zIndex:'20000'});for(const [name,tag]of[['lyrics','div'],['mini-lyrics','div'],['context-menu','div'],['folder-selection-list','div'],['textarea','textarea']]){const e=document.createElement(tag);e.dataset.task13=name;if(name==='mini-lyrics')e.id='miniPlayerLyricsContainer';e.className=name==='lyrics'?'lyrics-lines-container':name;Object.assign(e.style,{position:'relative',display:'block',width:'420px',height:'125px',overflow:'auto',scrollbarGutter:'stable',marginBottom:'10px',border:'1px solid #777'});e.tabIndex=0;const text=Array.from({length:80},(_,i)=>'Scroll verification line '+i);if(tag==='textarea')e.value=text.join('\n');else for(const line of text){const row=document.createElement('div');row.textContent=line;row.style.height='24px';e.appendChild(row)}panel.appendChild(e)}document.body.appendChild(panel)};
      b.useFixture=name=>{b.target=document.querySelector('[data-task13="'+name+'"]');return b.geometry()};
      return {hide:!!settings.uiPreferences.hideScrollbars,dark:settings.isDarkMode,system:settings.useSystemTheme,reduced:settings.uiPreferences.isReducedMotion};
    })()`);
    report.originalPreferences = original;
    await client.evaluate(`__scrollbarBench.navigate('/main-player/settings')`);
    report.checks.checkbox = await client.evaluate(
      `(async()=>{const e=document.getElementById('toggleHideScrollbars');const before=e.checked;e.click();await new Promise(r=>setTimeout(r,200));const s=await window.api.settings.getUserSettings();const result={before,after:document.getElementById('toggleHideScrollbars').checked,saved:s.uiPreferences.hideScrollbars,root:document.documentElement.classList.contains('hide-scrollbars')};document.getElementById('toggleHideScrollbars').click();await new Promise(r=>setTimeout(r,150));return result})()`
    );
    assert.equal(report.checks.checkbox.after, !report.checks.checkbox.before);
    assert.equal(report.checks.checkbox.saved, report.checks.checkbox.after);
    assert.equal(report.checks.checkbox.root, report.checks.checkbox.after);

    const pages = process.env.SCROLLBAR_PAGES?.split(',') ?? [
      'songs',
      'artists',
      'albums',
      'genres',
      'folders',
      'playlists',
      'queue',
      'settings'
    ];
    for (const page of pages) {
      await client.evaluate(`__scrollbarBench.navigate(${JSON.stringify('/main-player/' + page)})`);
      const passes = [];
      for (const hidden of [false, true, true, false]) {
        await client.evaluate(`__scrollbarBench.setHidden(${hidden})`);
        const target = await client.evaluate(`__scrollbarBench.pick()`);
        if (!target) {
          passes.push({ hidden, scrollable: false });
          continue;
        }
        if (hidden) {
          assert.equal(target.scrollbarWidth, 'none');
          assert.equal(target.gutter, 'auto');
          assert(target.gap <= 1, 'Hidden gutter retained empty space');
        }
        await client.evaluate(`__scrollbarBench.target.scrollTop=0`);
        await sleep(130);
        passes.push({
          hidden,
          scrollable: true,
          geometry: target,
          wheel: await wheel(client, target)
        });
      }
      report.pages.push({ page, passes });
      console.log(
        JSON.stringify({
          page,
          scrollable: passes.some((p) => p.scrollable),
          timings: passes
            .filter((p) => p.wheel)
            .map((p) => ({
              hidden: p.hidden,
              p95: Math.round(p.wheel.p95),
              over35: p.wheel.over35
            }))
        })
      );
    }

    await client.evaluate(`__scrollbarBench.navigate('/main-player/settings');`);
    await client.evaluate(`__scrollbarBench.mountFixtures()`);
    for (const hidden of [false, true]) {
      await client.evaluate(`__scrollbarBench.setHidden(${hidden})`);
      for (const name of [
        'lyrics',
        'mini-lyrics',
        'context-menu',
        'folder-selection-list',
        'textarea'
      ]) {
        const geometry = await client.evaluate(
          `__scrollbarBench.useFixture(${JSON.stringify(name)})`
        );
        if (hidden) {
          assert.equal(geometry.scrollbarWidth, 'none');
          assert.equal(geometry.gutter, 'auto');
          assert(geometry.gap <= 1);
        }
        const inputs = await inputChecks(client, geometry);
        assert(inputs.wheel, `${name}: wheel blocked`);
        assert(inputs.keyboard, `${name}: keyboard blocked`);
        assert(inputs.touch, `${name}: touch blocked`);
        report.fixtures.push({ name, hidden, geometry, inputs });
      }
    }
    await client.evaluate(`document.getElementById('task13-scroll-fixtures').remove()`);
    report.checks.defaultsAndModes = await client.evaluate(
      `(async()=>{const b=__scrollbarBench;const key=['settings','all'];const old=b.client.getQueryData(key);const checks=[];try{for(const dark of [false,true]){document.documentElement.classList.toggle('dark',dark);document.documentElement.classList.toggle('light',!dark);for(const reduced of [false,true]){b.client.setQueryData(key,prev=>({...prev,uiPreferences:{...prev.uiPreferences,isReducedMotion:reduced}}));await new Promise(r=>setTimeout(r,80));await b.setHidden(true);b.pick();checks.push({dark,reduced,root:document.documentElement.classList.contains('hide-scrollbars'),...b.geometry()})}}return checks}finally{b.client.setQueryData(key,old);document.documentElement.classList.toggle('dark',${original.dark});document.documentElement.classList.toggle('light',${!original.dark})}})()`
    );
    assert(
      report.checks.defaultsAndModes.every(
        (m) => m.root && m.scrollbarWidth === 'none' && m.gap <= 1
      )
    );
    report.success = true;
  } catch (error) {
    report.error = String(error.stack ?? error);
    throw error;
  } finally {
    try {
      await client.send('Emulation.setTouchEmulationEnabled', { enabled: false });
      await client.evaluate(`document.getElementById('task13-scroll-fixtures')?.remove()`);
      if (original) await client.evaluate(`__scrollbarBench.setHidden(${original.hide})`);
    } finally {
      client.close();
      const folder = path.join(__dirname, 'reports');
      await fs.mkdir(folder, { recursive: true });
      await fs.writeFile(
        path.join(
          folder,
          process.env.SCROLLBAR_PAGES
            ? 'scrollbar-preference-repeat.json'
            : 'scrollbar-preference.json'
        ),
        JSON.stringify(report, null, 2)
      );
      console.log(
        `Report: test/benchmarks/reports/${process.env.SCROLLBAR_PAGES ? 'scrollbar-preference-repeat.json' : 'scrollbar-preference.json'}`
      );
    }
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
