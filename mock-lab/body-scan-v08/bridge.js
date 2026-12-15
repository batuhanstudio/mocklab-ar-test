// Appended to WebSfM's pinned tests/bench/bench.js by the build.
// The upstream bench, stores and workers are used unchanged for real reconstruction.
window.mocklabScan = {
  protocol: 1,
  revision: 6,
  async run(files, video, onStep, options = {}) {
    if (window.__mocklabRunning) throw new Error('Bir tarama zaten çalışıyor.')
    window.__mocklabRunning = true
    let id = null, stage = 'Başlatma', mobile = /iPhone|iPad|iPod/i.test(navigator.userAgent || '') || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
    const fast = options.quality !== 'pro'
    const depthDim = fast ? (mobile ? 384 : 512) : (mobile ? 640 : 960)
    const urls = []
    const engineErrors = []
    const logger = useLog()
    const stopLog = logger.onLog(() => {
      const e = logger.entries.value.at(-1)
      if (e?.level === 'error') engineErrors.push(String(e.message))
    })
    const step = (n, m) => { stage = m; try { onStep(n, m) } catch (_) {} }
    try {
      if (!navigator.storage?.getDirectory) throw new Error('Tarayıcı yerel proje depolamasını desteklemiyor.')
      if (!files?.length || (!video && files.length < 8)) throw new Error('En az 8 örtüşen fotoğraf gerekli.')
      const b = window.bench
      // The input is a local Blob URL in the same origin, not an upload URL.
      const input = Array.from(files).map((f, i) => {
        const local = new File([f], video ? 'scan-video.' + (f.name.split('.').pop() || 'mp4') : ('frame-' + String(i + 1).padStart(3, '0') + '.' + (f.name.split('.').pop() || 'jpg')), { type: f.type })
        const url = URL.createObjectURL(local)
        urls.push(url)
        return { url, name: local.name }
      })
      // No learned-model downloads or cloud assistant.
      step(0, '0/7 · İşlemci ve yerel dosya sistemi hazırlanıyor.')
      await b.setPoolSize(mobile ? 1 : 2)
      step(0, '0/7 · Geçici tarama projesi açılıyor.')
      id = await b.start({ name: 'MockLab-Auto-' + Date.now(), sceneType: 'object' })
      step(1, '1/7 · Görüntüler yerel projeye alınıyor.')
      const n = video
        ? (await b.addVideo({ ...input[0], settings: { mode: 'auto', maxFrames: fast ? 24 : (mobile ? 36 : 48), overlap: 80, maxDim: fast ? 960 : (mobile ? 1280 : 1600), format: 'jpeg', jpegQuality: .95 } })).images
        : await b.addImages(input)
      if (n < 8) throw new Error('Yalnızca ' + n + ' kare okunabildi. Daha uzun, net ve örtüşen çekim yap.')
      step(2, '2/7 · ' + n + ' kare: ayırt edici görüntü noktaları aranıyor.')
      const detected = await b.detect({ detector: 'sift', maxDim: fast ? 960 : (mobile ? 1280 : 1600) })
      if (detected.images < 8 || detected.keypoints < 300) throw new Error('Yeterli görüntü ayrıntısı bulunamadı. Aydınlatmayı ve netliği iyileştir.')
      step(3, '3/7 · Görüntülerin ortak noktaları eşleştiriliyor.')
      const matched = await b.match({ strategy: video ? 'sequential' : 'exhaustive', matcher: 'bruteforce', useGpu: !mobile && !!navigator.gpu })
      if (matched.accepted < 5) throw new Error('Görüntüler yeterince eşleşmedi. Kamerayı daha yavaş hareket ettir.')
      step(4, '4/7 · Gerçek kamera konumları ve seyrek 3D yapı hesaplanıyor.')
      const sparse = await b.reconstruct({ posePriors: false })
      if (sparse.cameras < Math.max(6, Math.ceil(n * .6)) || sparse.points < 100) throw new Error('Yalnızca ' + sparse.cameras + '/' + n + ' kamera çözüldü. Taranan alanı yeniden çek.')
      step(5, '5/7 · ' + sparse.cameras + ' kamera çözüldü. Derinlik haritaları ve yoğun nokta bulutu hesaplanıyor.')
      // Use the production store directly: the benchmark wrapper also reads all saved
      // depth planes to hash them, an unnecessary memory spike on mobile.
      const depthOnce = async (gpu, dim) => {
        const budget = useComputeSettings().memBudgetBytes.value
        const settings = depthRunSettings({
          maxDim: dim, maxSources: fast ? 3 : 5, bestK: 3, iterations: fast ? 2 : 3, method: 'fast',
          keepMaps: false,
        }, { useGpu: gpu, memBudgetBytes: mobile ? Math.min(budget || 192*1048576,192*1048576) : budget })
        let last = -1
        await recon.computeDepthMaps(settings, (done, total, label, fraction) => {
          const f = Number.isFinite(fraction) ? Math.max(0, Math.min(1, fraction)) : total > 0 ? Math.max(0, Math.min(1, done / total)) : 0
          const percent = Math.floor(f * 100)
          if (percent !== last) { last = percent; step(5 + f * .8, '5/7 · Derinlik alt işlemi ' + percent + '% · ' + (gpu ? 'GPU' : 'CPU')) }
        })
        return recon.depthMapCount
      }
      let tryGpu = false
      try { tryGpu = !!(await navigator.gpu?.requestAdapter()) } catch (_) {}
      let maps = 0, firstError = ''
      engineErrors.length = 0
      try {
        step(5, '5/7 · Derinlik: ' + (tryGpu ? 'GPU' : 'CPU') + ' hesaplaması.')
        maps = await depthOnce(tryGpu, depthDim)
      } catch (e) { firstError = (e?.name || 'Error') + ': ' + e.message }
      if (maps < 3 && tryGpu) {
        step(5, '5/7 · GPU derinliği yetersiz. CPU ile yeniden deneniyor.')
        try { maps = await depthOnce(false, depthDim) } catch (e) { firstError += ' | CPU: ' + e.message }
      }
      if (maps < 3 && engineErrors.length) firstError += ' | Motor: ' + engineErrors.slice(-3).join(' / ')
      if (maps < 3) throw new Error('Derinlik haritası: ' + maps + '/3 gerekli. ' + (firstError ? firstError + '. ' : '') + 'Aynı sabit kolun gerçek, örtüşen çekimlerini kullan. Yapay üretilmiş farklı pozlar güvenilir değildir.')
      step(5, '5/7 · ' + maps + ' derinlik haritası hazır. Yoğun nokta bulutu hesaplanıyor.')
      const dense = await b.dense()
      if (dense.points < 1000) throw new Error('Yoğun yüzey yetersiz: ' + dense.points + ' nokta.')
      step(6, '6/7 · ' + dense.points + ' nokta: mesh ve gerçek fotoğraf dokusu oluşturuluyor.')
      const mesh = await b.mesh({ texture: false, fillHoles: false, trim: 'strong', maxTriangles: fast ? 45000 : (mobile ? 100000 : 180000) })
      if (mesh.triangles < 100) throw new Error('Kullanılabilir üçgen yüzey oluşmadı.')
      await b.texture({ pageSize: fast ? 1024 : 2048, maxPages: fast ? 1 : 2, maxScale: fast ? .5 : .65, unseen: 'remove', levelColours: true, useGpu: !mobile && !!navigator.gpu })
      const exported = await b.meshexport({ formats: ['glb'] })
      const blob = window.__benchExports?.[0]
      if (!exported.files?.length || !blob?.size) throw new Error('Dokulu GLB üretilemedi.')
      if (blob.size > 160 * 1024 * 1024) throw new Error('Model mobil editör için fazla büyük.')
      step(7, '7/7 · Gerçek mesh oluşturuldu. Model otomatik aktarılıyor.')
      return { blob, cameras: sparse.cameras, images: n, triangles: mesh.triangles }
    } catch (e) {
      throw new Error(stage + ' | ' + (e?.name || 'Error') + ': ' + (e?.message || e), { cause: e })
    } finally {
      for (const url of urls) URL.revokeObjectURL(url)
      // Only this run's project. A browser crash or storage error may leave local data.
      if (id) {
        try {
          try { await flushPersistence() } catch (e) { console.warn('Temporary project pending writes:', e) }
          await projects.deleteProjectById(id)
        } catch (e) {
          try { onStep(5, 'Yerel geçici proje temizlenemedi (' + (e?.name || 'Error') + '): ' + e.message + '. Tarayıcı site verilerinde kalmış olabilir.') } catch (_) {}
          console.warn('MockLab local project cleanup:', e)
        }
      }
      stopLog()
      window.__mocklabRunning = false
    }
  },
}
