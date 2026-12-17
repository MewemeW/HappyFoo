// Bundle with esbuild --bundle --platform=node --define:import.meta.env.DEV=false
import assert from 'node:assert/strict';
import { Brain } from '../src/engine/brain';
import { dayKey } from '../src/engine/dates';
import { COMMUNITY, PUBLIC_REPO, PUBLIC_REPO_READY, buildIssueUrl, discussionsUrl, releaseTagUrl, releasesUrl } from '../src/engine/links';
import { Store } from '../src/engine/store';
import { checkForUpdate, isNewerVersion } from '../src/engine/updater';
import { isSafeExternalUrl, openExternal } from '../src/desktop/native';
import { UpdaterController, type NativeUpdateHandle, type UpdateState } from '../src/desktop/updater';
import { setLang } from '../src/i18n';

let real = 0;
Object.defineProperty(performance, 'now', { value: () => real, configurable: true });

function makeBrain() {
  const simNow = new Date(2026, 5, 11, 10, 0, 0).getTime();
  const store = new Store();
  store.finishSetup(store.settings, dayKey(simNow), []);
  return new Brain({ now: () => simNow }, store);
}

async function run() {
  // ---------- 1. isNewerVersion ----------
  assert.equal(isNewerVersion('0.2.0', '0.1.0'), true);
  assert.equal(isNewerVersion('v0.2.0', '0.1.0'), true);
  assert.equal(isNewerVersion('V0.2.0', 'v0.1.0'), true);
  assert.equal(isNewerVersion('0.1.1', '0.1.0'), true);
  assert.equal(isNewerVersion('1.0.0', '0.9.9'), true);
  assert.equal(isNewerVersion('0.1.0', '0.1.0'), false);
  assert.equal(isNewerVersion('v0.1.0', '0.1.0'), false);
  assert.equal(isNewerVersion('0.0.9', '0.1.0'), false);
  // prerelease handling
  assert.equal(isNewerVersion('0.1.0', '0.1.0-beta.1'), true);
  assert.equal(isNewerVersion('0.1.0', '0.1.0-web'), true);
  assert.equal(isNewerVersion('0.1.0-beta.1', '0.1.0'), false);
  assert.equal(isNewerVersion('0.1.0-beta.10', '0.1.0-beta.2'), true);
  assert.equal(isNewerVersion('0.1.0-beta.2', '0.1.0-beta.10'), false);
  assert.equal(isNewerVersion('0.1.0-rc.1', '0.1.0-beta.9'), true);
  assert.equal(isNewerVersion('0.1.0-alpha.1', '0.1.0-alpha'), true);
  assert.equal(isNewerVersion('0.1.0-1', '0.1.0-alpha'), false);
  assert.equal(isNewerVersion('0.1.0-alpha', '0.1.0-1'), true);
  // build metadata ignored
  assert.equal(isNewerVersion('0.1.0+build.2', '0.1.0+build.1'), false);
  // malformed
  assert.equal(isNewerVersion('', '0.1.0'), false);
  assert.equal(isNewerVersion('not-a-ver', '0.1.0'), false);
  assert.equal(isNewerVersion('0.2.0', 'bad'), false);
  assert.equal(isNewerVersion('0.1.0-', '0.1.0'), false);
  assert.equal(isNewerVersion('1.2.3.4', '0.1.0'), false);
  console.log('1. isNewerVersion passed');

  // ---------- 2. checkForUpdate ----------
  const mockResponse = (status: number, body: unknown) =>
    ({
      ok: status >= 200 && status < 300,
      status,
      json: async () => body,
    }) as Response;

  // Available newer release
  let seenUrl = '';
  let seenAccept = '';
  const available = await checkForUpdate('0.1.0', {
    fetchFn: async (input, init) => {
      seenUrl = String(input);
      seenAccept = (init?.headers as Record<string, string>)?.Accept ?? '';
      return mockResponse(200, {
        tag_name: 'v0.2.0',
        html_url: 'https://github.com/MewemeW/HappyFoo/releases/tag/v0.2.0',
        draft: false,
        prerelease: false,
        body: 'Bug fixes and polish',
      });
    },
  });
  assert.equal(seenUrl, `https://api.github.com/repos/${PUBLIC_REPO}/releases/latest`);
  assert.equal(seenAccept, 'application/vnd.github+json');
  assert.deepEqual(available, {
    status: 'available',
    version: '0.2.0',
    url: 'https://github.com/MewemeW/HappyFoo/releases/tag/v0.2.0',
    notes: 'Bug fixes and polish',
  });

  // Already latest
  const latest = await checkForUpdate('0.2.0', {
    fetchFn: async () =>
      mockResponse(200, {
        tag_name: 'v0.2.0',
        html_url: 'https://github.com/MewemeW/HappyFoo/releases/tag/v0.2.0',
        draft: false,
        prerelease: false,
      }),
  });
  assert.deepEqual(latest, { status: 'latest' });

  // Draft ignored
  const draft = await checkForUpdate('0.1.0', {
    fetchFn: async () =>
      mockResponse(200, {
        tag_name: 'v0.9.0',
        html_url: 'https://github.com/MewemeW/HappyFoo/releases/tag/v0.9.0',
        draft: true,
        prerelease: false,
      }),
  });
  assert.deepEqual(draft, { status: 'latest' });

  // Prerelease ignored
  const prerelease = await checkForUpdate('0.1.0', {
    fetchFn: async () =>
      mockResponse(200, {
        tag_name: 'v0.9.0-rc.1',
        html_url: 'https://github.com/MewemeW/HappyFoo/releases/tag/v0.9.0-rc.1',
        draft: false,
        prerelease: true,
      }),
  });
  assert.deepEqual(prerelease, { status: 'latest' });

  // 404 returns unavailable gracefully
  const notFound = await checkForUpdate('0.1.0', {
    fetchFn: async () => mockResponse(404, { message: 'Not Found' }),
  });
  assert.deepEqual(notFound, { status: 'unavailable' });

  // Offline / network throw returns unavailable gracefully
  const offline = await checkForUpdate('0.1.0', {
    fetchFn: async () => {
      throw new Error('ECONNREFUSED');
    },
  });
  assert.deepEqual(offline, { status: 'unavailable' });

  // Non-GitHub URLs rejected
  for (const badUrl of [
    'https://evil.example/MewemeW/HappyFoo/releases/tag/v0.2.0',
    'http://github.com/MewemeW/HappyFoo/releases/tag/v0.2.0',
    'javascript:alert(1)',
    'https://github.com/MewemeW/HappyFoo/releases/tag/v0.2.0 with spaces',
    'https://github.com/MewemeW/HappyFoo\nnewline',
  ]) {
    const bad = await checkForUpdate('0.1.0', {
      fetchFn: async () =>
        mockResponse(200, {
          tag_name: 'v0.2.0',
          html_url: badUrl,
          draft: false,
          prerelease: false,
        }),
    });
    assert.deepEqual(bad, { status: 'unavailable' }, `expected rejection for ${badUrl}`);
  }
  console.log('2. checkForUpdate passed');

  // ---------- 3. Brain.notifyUpdate ----------
  const releaseUrl = 'https://github.com/MewemeW/HappyFoo/releases/tag/v0.2.0';

  // Action creation, EN/ZH + species re-voice, 'open' callback, once-per-session dedup
  setLang('zh');
  {
    const brain = makeBrain();
    const opened: string[] = [];
    brain.onOpenUrl((u) => opened.push(u));

    assert.equal(brain.notifyUpdate({ version: 'v0.2.0', url: releaseUrl }), true);
    const act = brain.getSnapshot().action!;
    assert.equal(act.kind, 'update');
    assert.equal(act.pose, 'sign');
    assert.equal(act.sign, '新版本');
    assert(act.lines?.[0].includes('0.2.0'));
    assert.deepEqual(
      act.buttons?.map((b) => b.id),
      ['open', 'later'],
    );

    // Switching species re-voices active update bubble
    const catLine = act.lines![0];
    brain.setSpecies('dog');
    assert.notEqual(brain.getSnapshot().action?.lines?.[0], catLine);

    // Once-per-session dedup (same or different version)
    assert.equal(brain.notifyUpdate({ version: '0.2.0', url: releaseUrl }), false);
    assert.equal(brain.notifyUpdate({ version: '0.3.0', url: releaseUrl }), false);

    // Clicking 'open' invokes onOpenUrl and closes bubble
    brain.respond('open');
    assert.deepEqual(opened, [releaseUrl]);
    assert.equal(brain.getSnapshot().action, null);
  }

  // English labels + 'later' dismiss (does not open URL) + persisted dismissal across sessions
  setLang('en');
  {
    const memStorage = new Map<string, string>();
    const prevStorage = (globalThis as unknown as { localStorage?: Storage }).localStorage;
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: {
        getItem: (k: string) => memStorage.get(k) ?? null,
        setItem: (k: string, v: string) => memStorage.set(k, v),
        removeItem: (k: string) => memStorage.delete(k),
        clear: () => memStorage.clear(),
        key: (i: number) => [...memStorage.keys()][i] ?? null,
        get length() {
          return memStorage.size;
        },
      },
    });
    try {
      const brain1 = makeBrain();
      const opened: string[] = [];
      brain1.onOpenUrl((u) => opened.push(u));

      assert.equal(brain1.notifyUpdate({ version: '0.2.0', url: releaseUrl }), true);
      assert.equal(brain1.getSnapshot().action?.sign, 'NEW');
      assert.deepEqual(
        brain1.getSnapshot().action?.buttons?.map((b) => b.label),
        ['View release', 'Later'],
      );
      brain1.respond('later');
      assert.deepEqual(opened, []);
      assert.equal(brain1.getSnapshot().action, null);

      // Next session: same dismissed version 0.2.0 is skipped, newer 0.3.0 notifies
      const brain2 = makeBrain();
      assert.equal(brain2.notifyUpdate({ version: '0.2.0', url: releaseUrl }), false);
      assert.equal(brain2.notifyUpdate({ version: '0.3.0', url: 'https://github.com/MewemeW/HappyFoo/releases/tag/v0.3.0' }), true);
      assert.equal(brain2.getSnapshot().action?.kind, 'update');
    } finally {
      if (prevStorage === undefined) delete (globalThis as unknown as { localStorage?: Storage }).localStorage;
      else Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: prevStorage });
    }
  }

  // Queues while hidden and while fullscreen, surfaces on exit
  setLang('zh');
  {
    const brainH = makeBrain();
    brainH.setHidden(true);
    assert.equal(brainH.notifyUpdate({ version: '0.2.0', url: releaseUrl }), true);
    assert.equal(brainH.getSnapshot().action, null);
    assert.equal(brainH.getSnapshot().queued, 1);
    brainH.setHidden(false);
    assert.equal(brainH.getSnapshot().action?.kind, 'update');
    assert.equal(brainH.getSnapshot().queued, 0);

    const brainF = makeBrain();
    brainF.setFullscreen(true);
    assert.equal(brainF.notifyUpdate({ version: '0.2.0', url: releaseUrl }), true);
    assert.equal(brainF.getSnapshot().action, null);
    assert.equal(brainF.getSnapshot().queued, 1);
    brainF.setFullscreen(false);
    assert.equal(brainF.getSnapshot().action?.kind, 'update');
    assert.equal(brainF.getSnapshot().queued, 0);

    // Queues while busy (e.g. during boot walk-in) and surfaces when busy clears
    const brainB = makeBrain();
    brainB.setBusy(true);
    assert.equal(brainB.notifyUpdate({ version: '0.2.0', url: releaseUrl }), true);
    assert.equal(brainB.getSnapshot().action, null);
    assert.equal(brainB.getSnapshot().queued, 1);
    brainB.setBusy(false);
    assert.equal(brainB.getSnapshot().action?.kind, 'update');
    assert.equal(brainB.getSnapshot().queued, 0);

    // Rejects non-https URL
    const brainBad = makeBrain();
    assert.equal(brainBad.notifyUpdate({ version: '0.2.0', url: 'http://github.com/MewemeW/HappyFoo' }), false);
  }
  console.log('3. Brain.notifyUpdate passed');

  // ---------- 4. Central links, buildIssueUrl & external URL safety ----------
  assert.equal(PUBLIC_REPO, 'MewemeW/HappyFoo');
  assert.equal(PUBLIC_REPO_READY, true);
  assert.equal(COMMUNITY.wecomQr, '');
  assert.equal(COMMUNITY.discordUrl, '');
  assert.equal(discussionsUrl(), 'https://github.com/MewemeW/HappyFoo/discussions');
  assert.equal(releasesUrl(), 'https://github.com/MewemeW/HappyFoo/releases/latest');
  assert.equal(releaseTagUrl('v0.2.0'), 'https://github.com/MewemeW/HappyFoo/releases/tag/v0.2.0');
  assert.equal(releaseTagUrl('0.2.0'), 'https://github.com/MewemeW/HappyFoo/releases/tag/v0.2.0');

  const sampleDiag = 'HappyFoo 0.1.0\n系统：macOS 15.2（aarch64）\n宠物：Mitten\n最近的错误日志：无';
  const issueUrl = buildIssueUrl(sampleDiag);
  assert(issueUrl.startsWith('https://github.com/MewemeW/HappyFoo/issues/new?'));
  assert(isSafeExternalUrl(issueUrl));
  const parsed = new URL(issueUrl);
  assert(parsed.searchParams.get('body')?.includes('HappyFoo 0.1.0'));
  assert(parsed.searchParams.get('body')?.includes('Mitten'));

  // Huge diagnostics must still fit within the 2048-char external URL limit and contain no unencoded unsafe chars
  const hugeDiag = Array.from({ length: 50 }, (_, i) => `[10:00:${String(i).padStart(2, '0')}] 错误详情 ${i} /Users/<user>/file.ts`).join('\n');
  const hugeUrl = buildIssueUrl(hugeDiag);
  assert(hugeUrl.length <= 2048, `expected <= 2048 chars, got ${hugeUrl.length}`);
  assert(isSafeExternalUrl(hugeUrl));
  assert(!/["\\`<>\{\}|^\s]/.test(hugeUrl), 'issue URL must not contain unencoded URI-illegal chars');

  assert.equal(isSafeExternalUrl('https://github.com/MewemeW/HappyFoo'), true);
  assert.equal(isSafeExternalUrl('http://github.com/MewemeW/HappyFoo'), false);
  assert.equal(isSafeExternalUrl('file:///etc/passwd'), false);
  assert.equal(isSafeExternalUrl('javascript:alert(1)'), false);
  assert.equal(isSafeExternalUrl('https://github.com/a b'), false);
  assert.equal(isSafeExternalUrl('https://github.com/a\nb'), false);
  await assert.rejects(() => openExternal('http://example.com'));
  console.log('4. Links, buildIssueUrl & URL safety passed');

  // ---------- 5. UpdaterController (in-app download/install, fallback, retry, cleanup) ----------
  {
    const order: string[] = [];
    const seenStates: UpdateState[] = [];
    const handle1: NativeUpdateHandle = {
      version: '0.2.0',
      body: 'Night shift support',
      async download(onEvent) {
        order.push('download');
        onEvent?.({ event: 'Started', data: { contentLength: 200 } });
        onEvent?.({ event: 'Progress', data: { chunkLength: 100 } });
        onEvent?.({ event: 'Progress', data: { chunkLength: 100 } });
        onEvent?.({ event: 'Finished' });
      },
      async install() {
        order.push('install');
      },
      async close() {
        order.push('close');
      },
    };
    const ctrl = new UpdaterController({
      isDesktop: true,
      isUpdaterReady: async () => true,
      checkNative: async () => handle1,
      checkGithub: async () => {
        throw new Error('should not hit GitHub fallback when native succeeds');
      },
      flushData: async () => {
        order.push('flushData');
      },
      relaunch: async () => {
        order.push('relaunch');
      },
      recordError: () => {},
    });
    ctrl.subscribe(() => seenStates.push(ctrl.getSnapshot()));

    const checked = await ctrl.check('0.1.0');
    assert.deepEqual(checked, {
      status: 'available',
      version: '0.2.0',
      url: 'https://github.com/MewemeW/HappyFoo/releases/tag/v0.2.0',
      notes: 'Night shift support',
      canInstall: true,
    });

    const installed = await ctrl.install();
    assert.equal(installed, true);
    // Data MUST flush before install() (Windows exits inside install()) and relaunch runs after
    assert.deepEqual(order, ['download', 'flushData', 'install', 'close', 'relaunch']);
    const pcts = seenStates.filter((s) => s.status === 'downloading').map((s) => s.progress);
    assert.deepEqual(pcts, [null, 0, 50, 100]);
    assert(seenStates.some((s) => s.status === 'installing'));
  }

  {
    // Native check failure (e.g. missing latest.json) falls back to GitHub Releases with canInstall: false
    const recorded: string[] = [];
    const ctrl = new UpdaterController({
      isDesktop: true,
      isUpdaterReady: async () => true,
      checkNative: async () => {
        throw new Error('404 Not Found');
      },
      checkGithub: async () => ({
        status: 'available',
        version: '0.2.0',
        url: releaseUrl,
      }),
      flushData: async () => {},
      relaunch: async () => {},
      recordError: (_err, ctx) => recorded.push(ctx ?? ''),
    });
    const res = await ctrl.check('0.1.0');
    assert.deepEqual(res, { status: 'available', version: '0.2.0', url: releaseUrl, canInstall: false });
    assert.deepEqual(recorded, ['updater:check']);
  }

  {
    // Unconfigured pubkey skips checkNative and uses GitHub fallback cleanly
    let nativeCalled = false;
    const ctrl = new UpdaterController({
      isDesktop: true,
      isUpdaterReady: async () => false,
      checkNative: async () => {
        nativeCalled = true;
        return null;
      },
      checkGithub: async () => ({ status: 'latest' }),
      flushData: async () => {},
      relaunch: async () => {},
      recordError: () => {},
    });
    const res = await ctrl.check('0.1.0');
    assert.equal(nativeCalled, false);
    assert.deepEqual(res, { status: 'latest' });
  }

  {
    // Failed download enters error state, releases handle, and retry fetches fresh handle & succeeds
    let closedFirst = 0;
    let attempt = 0;
    let relaunched = 0;
    const ctrl = new UpdaterController({
      isDesktop: true,
      isUpdaterReady: async () => true,
      checkNative: async () => {
        attempt++;
        const n = attempt;
        return {
          version: '0.2.0',
          async download() {
            if (n === 1) throw new Error('network dropped');
          },
          async install() {},
          async close() {
            if (n === 1) closedFirst++;
          },
        };
      },
      checkGithub: async () => ({ status: 'unavailable' }),
      flushData: async () => {},
      relaunch: async () => {
        relaunched++;
      },
      recordError: () => {},
    });
    await ctrl.check('0.1.0');
    assert.equal(await ctrl.install(), false);
    assert.equal(closedFirst, 1);
    assert.equal(ctrl.getSnapshot().status, 'error');

    // Retry succeeds with a fresh native handle
    assert.equal(await ctrl.install(), true);
    assert.equal(attempt, 2);
    assert.equal(relaunched, 1);
  }

  {
    // Re-checking closes previous unused native update resource
    let closedCount = 0;
    const makeHandle = (): NativeUpdateHandle => ({
      version: '0.2.0',
      async download() {},
      async install() {},
      async close() {
        closedCount++;
      },
    });
    const ctrl = new UpdaterController({
      isDesktop: true,
      isUpdaterReady: async () => true,
      checkNative: async () => makeHandle(),
      checkGithub: async () => ({ status: 'latest' }),
      flushData: async () => {},
      relaunch: async () => {},
      recordError: () => {},
    });
    await ctrl.check('0.1.0');
    await ctrl.check('0.1.0');
    assert.equal(closedCount, 1, 'previous Update handle must be closed on re-check');
  }
  console.log('5. UpdaterController flow, fallback, retry & cleanup passed');

  // ---------- 6. Brain in-app update bubble & progress states ----------
  setLang('zh');
  {
    const brain = makeBrain();
    let installClicks = 0;
    const opened: string[] = [];
    brain.onInstallUpdate(() => installClicks++);
    brain.onOpenUrl((u) => opened.push(u));

    assert.equal(brain.notifyUpdate({ version: '0.2.0', url: releaseUrl, canInstall: true }), true);
    assert.deepEqual(
      brain.getSnapshot().action?.buttons?.map((b) => [b.id, b.label]),
      [
        ['install', '立即更新'],
        ['later', '先不了'],
      ],
    );

    // Clicking 'install' invokes onInstallUpdate and switches to non-dismissible downloading bubble
    brain.respond('install');
    assert.equal(installClicks, 1);
    assert.equal(brain.getSnapshot().action?.kind, 'update');
    assert.equal(brain.getSnapshot().action?.buttons, undefined);
    assert(brain.getSnapshot().action?.lines?.[0].includes('正在下载'));

    // Poking or fullscreen must not wipe active downloading bubble
    brain.poke();
    assert.equal(brain.getSnapshot().action?.kind, 'update');
    brain.setFullscreen(true);
    assert.equal(brain.getSnapshot().action?.kind, 'update');
    brain.setFullscreen(false);

    // Live progress & installing states
    brain.setUpdateProgress({ version: '0.2.0', url: releaseUrl, phase: 'downloading', progress: 42 });
    assert(brain.getSnapshot().action?.lines?.[0].includes('42%'));
    brain.setUpdateProgress({ version: '0.2.0', url: releaseUrl, phase: 'installing' });
    assert(brain.getSnapshot().action?.lines?.[0].includes('正在安装并重启'));

    // Error state offers retry, manual download, and later
    brain.setUpdateProgress({ version: '0.2.0', url: releaseUrl, phase: 'error' });
    assert.deepEqual(
      brain.getSnapshot().action?.buttons?.map((b) => b.id),
      ['install', 'open', 'later'],
    );
    brain.respond('open');
    assert.deepEqual(opened, [releaseUrl]);
    assert.equal(brain.getSnapshot().action, null);
  }
  console.log('6. Brain in-app update bubble & progress states passed');

  console.log('All updater tests passed!');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
