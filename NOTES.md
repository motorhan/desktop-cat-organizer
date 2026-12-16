# Pati — Masaüstü Kedisi

Görev çubuğunun üstünde uyuyan bir kedi. Kediye tıklayınca uyanır, "tamam ortalığı topluyorum" der,
seçilen klasörlerdeki (varsayılan: Masaüstü) dosyaları kategorilere göre klasörlere taşır, sonucu söyler
ve uykusuna döner.

## Kullanım
- **Sol tık (veya Ctrl+Alt+P):** kedi uyanır ve "Ne yapmak istiyorsun?" menüsü açılır.
  Numara tuşları (1-9, 0), ok tuşları ve Esc çalışır.
- **Sürükle (sağa/sola):** kedinin görev çubuğundaki yerini değiştir (yer hatırlanır).
- **Sağ tık / tepsi simgesi:** Ne yapmak istiyorsun?, Masaüstünü şimdi topla, Son düzenlemeyi geri al, Ayarlar, Kediyi göster/gizle,
  Her zaman üstte, Windows açılınca başlat, Çıkış.
- **Balona tık:** balonu kapatır; ekran görüntüsünden sonra dosyayı, toplamadan sonra klasörü açar.

## Menü (sürüm 1.1)
| # | Eylem | Ne yapar |
|---|---|---|
| 1 | Masaüstünü topla | Dosyaları kategori klasörlerine taşır |
| 2 | İndirilenleri topla | İndirilenler'i kendi içinde kategori klasörlerine ayırır |
| 3 | Ekran görüntüsü | Tüm ekran(lar)ı Resimler\Pati Ekran Görüntüleri'ne kaydeder, ana ekranı panoya kopyalar |
| 4 | Alan seçerek çek | Windows Ekran Alıntısı'nı açar (ms-screenclip:) |
| 5 | Sekmeyi kapat (1/3/5) | Öndeki tarayıcıyı (Chrome, Edge, Firefox, Opera, Brave, Vivaldi…) öne getirip Ctrl+W gönderir; tarayıcı öne gelmezse tuş göndermez |
| 6 | Sekmeyi geri aç | Ctrl+Shift+T |
| 7 | Pencereleri diz | En fazla 12 açık pencereyi ana ekranda ızgaraya dizer |
| 8 | Masaüstünü göster | Tüm pencereleri indirir / geri getirir |
| 9 | Sesi kapat / aç | Sessiz tuşu |
| 0 | Ekranı kilitle | LockWorkStation |
| – | Çöpü boşalt | İki kez basma onayıyla Geri Dönüşüm Kutusu'nu boşaltır |
| – | Toplamayı geri al | Son toplamada taşınan dosyaları eski yerine koyar |

Windows eylemleri sabit PowerShell betikleriyle (tam yol: System32\WindowsPowerShell\v1.0) gizli pencerede çalışır;
betiğe kullanıcı metni girmez, yalnız doğrulanmış sekme sayısı (1/3/5) eklenir.

## Varsayılan kurallar
- Klasörlere hiç dokunulmaz; yalnız dosyalar ve kısayollar (.lnk/.url) taşınır.
- Kategoriler: Resimler (psd dahil), Modelleme Dosyaları (3dm, stl, obj, step, dwg, skp, blend, 3mf, gcode…),
  Program Kısayolları, Belgeler, Videolar, Müzik, Arşivler, Kurulum Dosyaları. "Diğer" (*) kapalı.
- Hedef klasörler varsayılan olarak Masaüstü'nde aynı adlı klasörler; her biri Ayarlar'dan değiştirilebilir.
- Aynı adda dosya varsa üzerine yazılmaz, "ad (2).uzantı" olarak kaydedilir.
- Açık/kilitli dosyalar yerinde bırakılır ve kedi bunu söyler.
- Son düzenleme `%APPDATA%\Pati\history.json` içinde tutulur, "geri al" ile eski yerine döner.
- Ayarlar: `%APPDATA%\Pati\settings.json`.

## Yapı
- `src/organizer.js` — düzenleme motoru (Electron'dan bağımsız, testli)
- `src/lines.js` — kedinin cümleleri (testli)
- `src/main.js` — pencere, tepsi, menü, IPC (gönderen doğrulama + girdi doğrulama)
- `src/renderer/` — kedi (SVG + CSS animasyon) ve ayarlar penceresi

## Güvenlik
contextIsolation, sandbox açık; nodeIntegration kapalı; katı CSP (inline script/style yok);
uzak istekler engelli; izin istekleri reddedilir; navigasyon ve yeni pencere kapalı; innerHTML yok.
Electron sigortaları: RunAsNode, NODE_OPTIONS ve inspect kapalı, yalnız asar'dan yükleme açık.

## Durum (sürüm 1.1.0)
- `npm test`: 26/26 geçti. `npm audit --omit=dev`: 0 açık.
- Linux + Xvfb uçtan uca: kedi tıklama → menü açılır; Masaüstünü topla (5 dosya taşındı, klasör ve .plist yerinde);
  3 tuşu → ekran görüntüsü kaydedildi; Esc → menü kapanır, kedi uyur; geçersiz IPC eylemi yok sayıldı.
- Windows'ta denenmedi: PowerShell eylemleri (sekme, pencere dizme, ses, kilit, çöp), saydam pencere ve görev çubuğu hizası.
- 1.0 → 1.1: kedi tıklanınca doğrudan toplamak yerine menü açılıyor.

## Sıradaki fikirler
- Görev çubuğu üstte/yanda ise kediyi ona göre yerleştirme.
- Tam ekran video/oyun açıkken kediyi otomatik gizleme.
- Belirli saatte otomatik toplama.
- Menüde hangi karoların görüneceğini Ayarlar'dan seçme.
- Yinelenen sekmeleri kapatma (tarayıcı eklentisi gerektirir).
- Kurulum programı (NSIS) ve kod imzalama.
