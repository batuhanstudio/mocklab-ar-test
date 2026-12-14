// Appended to WebSfM's pinned tests/bench/bench.js by the build.
// The upstream bench, stores and workers are used unchanged for real reconstruction.
window.mocklabScan = {
  protocol: 1,
  async run(files, video, onStep) {
    if (window.__mocklabRunning) throw new Error('Bir tarama zaten çalışıyor.')
    window.__mocklabRunning = true
    let id = null, stage = 'Başlatma', mobile = /iPhone|iPad|iPod/i.test(navigator.userAgent || '') || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
    const urls = []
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
        ? (await b.addVideo({ ...input[0], settings: { mode: 'auto', maxFrames: mobile ? 24 : 40, overlap: 80, maxDim: mobile ? 960 : 1600, format: 'jpeg', jpegQuality: .95 } })).images
        : await b.addImages(input)
      if (n < 8) throw new Error('Yalnızca ' + n + ' kare okunabildi. Daha uzun, net ve örtüşen çekim yap.')
      step(2, '2/7 · ' + n + ' kare: ayırt edici görüntü noktaları aranıyor.')
      const detected = await b.detect({ detector: 'sift', maxDim: mobile ? 960 : 1600 })
      if (detected.images < 8 || detected.keypoints < 300) throw new Error('Yeterli görüntü ayrıntısı bulunamadı. Aydınlatmayı ve netliği iyileştir.')
      step(3, '3/7 · Görüntülerin ortak noktaları eşleştiriliyor.')
      const matched = await b.match({ strategy: video ? 'sequential' : 'exhaustive', matcher: 'bruteforce', useGpu: !!navigator.gpu })
      if (matched.accepted < 5) throw new Error('Görüntüler yeterince eşleşmedi. Kamerayı daha yavaş hareket ettir.')
      step(4, '4/7 · Gerçek kamera konumları ve seyrek 3D yapı hesaplanıyor.')
      const sparse = await b.reconstruct({ posePriors: false })
      if (sparse.cameras < Math.max(6, Math.ceil(n * .6)) || sparse.points < 100) throw new Error('Yalnızca ' + sparse.cameras + '/' + n + ' kamera çözüldü. Taranan alanı yeniden çek.')
      step(5, '5/7 · ' + sparse.cameras + ' kamera çözüldü. Derinlik haritaları ve yoğun nokta bulutu hesaplanıyor.')
      const depth = await b.depth({ useGpu: !!navigator.gpu, ...(mobile ? { maxDim: 640, bestK: 3 } : {}) })
      if (depth.depthMaps < 3) throw new Error('Yeterli derinlik verisi yok.')
      const dense = await b.dense()
      if (dense.points < 1000) throw new Error('Yoğun yüzey yetersiz: ' + dense.points + ' nokta.')
      step(6, '6/7 · ' + dense.points + ' nokta: mesh ve gerçek fotoğraf dokusu oluşturuluyor.')
      const mesh = await b.mesh({ texture: false, fillHoles: false, trim: 'strong', maxTriangles: mobile ? 80000 : 180000 })
      if (mesh.triangles < 100) throw new Error('Kullanılabilir üçgen yüzey oluşmadı.')
      await b.texture({ pageSize: mobile ? 1024 : 2048, maxPages: 2, maxScale: mobile ? .5 : .65, unseen: 'remove', levelColours: true, useGpu: !!navigator.gpu })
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
          await flushPersistence()
          await projects.deleteProjectById(id)
        } catch (e) {
          step(7, 'Yerel geçici proje temizlenemedi; tarayıcı site verilerinde kalmış olabilir.')
          console.warn('MockLab local project cleanup:', e)
        }
      }
      window.__mocklabRunning = false
    }
  },
}
