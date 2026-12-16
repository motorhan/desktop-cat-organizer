# Desktop Cat Organizer (Pati) — Masaüstü Kedisi ve Hızlı Düzenleyici

Windows görev çubuğunun üstünde huzurla uyuyan, tıkladığınızda (veya `Ctrl+Alt+P` ile) uyanıp masaüstünüzü ve indirilenlerinizi kategorilere ayırarak düzenleyen, ekran görüntüsü alma, pencere dizme ve hızlı sistem eylemleri sunan hafif bir **Electron** masaüstü asistanı.

> **Tamamen yerel ve güvenli:** İnternete bağlanmaz, veri toplamaz. Katı Electron güvenlik politikaları (`contextIsolation`, `sandbox`, `CSP`, `nodeIntegration: false`) ile geliştirilmiştir.

---

## Özellikler

- **Canlı SVG + CSS Kedi Animasyonu:** Görev çubuğunun üstünde uyur, tıklandığında uyanır, eylem sonucunu konuşma balonuyla söyler ve tekrar uykuya dalar.
- **Akıllı Dosya Düzenleyici:** Masaüstü veya İndirilenler klasöründeki dosyaları ve kısayolları (`.lnk`, `.url`) uzantılarına göre kategori klasörlerine taşır — mevcut klasörlere asla dokunmaz.
- **Güvenli Taşıma & Tek Tıkla Geri Al:**
  - Aynı isimde dosya varsa üzerine yazmaz; `dosya (2).uzantı` olarak yeniden adlandırır.
  - Açık veya kilitli dosyaları atlar ve kullanıcıyı bilgilendirir.
  - Son düzenleme geçmişi `%APPDATA%\Pati\history.json` içinde saklanır ve tek tıkla geri alınabilir.
- **12 Hızlı Masaüstü Eylemi:** Klavye kısayolları (`1-9`, `0`, ok tuşları, `Esc`) destekli hızlı menü.
- **Sürüklenebilir Konum:** Kediyi görev çubuğu boyunca sağa/sola sürükleyebilirsiniz; konumu otomatik hatırlanır.
- **Sistem Tepsisi & Ayarlar Penceresi:** Kategorileri, hedef klasörleri, "Her zaman üstte" ve "Windows açılınca başlat" tercihlerini özelleştirin.

---

## Hızlı Menü Eylemleri (v1.1)

| Kısayol | Eylem | Açıklama |
|---|---|---|
| `1` | **Masaüstünü topla** | Masaüstündeki dosyaları kategori klasörlerine taşır |
| `2` | **İndirilenleri topla** | İndirilenler klasörünü kendi içinde kategorilere ayırır |
| `3` | **Ekran görüntüsü** | Tüm ekranları `Resimler\Pati Ekran Görüntüleri` altına kaydeder ve ana ekranı panoya kopyalar |
| `4` | **Alan seçerek çek** | Windows Ekran Alıntısı aracını (`ms-screenclip:`) açar |
| `5` | **Sekmeyi kapat (1/3/5)** | Öndeki tarayıcıyı (Chrome, Edge, Firefox, Opera, Brave, Vivaldi…) öne getirip `Ctrl+W` gönderir |
| `6` | **Sekmeyi geri aç** | Kapatılan tarayıcı sekmesini geri açar (`Ctrl+Shift+T`) |
| `7` | **Pencereleri diz** | En fazla 12 açık pencereyi ana ekranda ızgara düzenine dizer |
| `8` | **Masaüstünü göster** | Tüm pencereleri simge durumuna küçültür / geri getirir |
| `9` | **Sesi kapat / aç** | Sistem sesini sessize alır / açar |
| `0` | **Ekranı kilitle** | Windows oturumunu kilitler (`LockWorkStation`) |
| `–` | **Çöpü boşalt** | İki kez basma onayıyla Geri Dönüşüm Kutusu'nu boşaltır |
| `–` | **Toplamayı geri al** | Son düzenlemede taşınan tüm dosyaları eski yerlerine geri koyar |

---

## Varsayılan Dosya Kategorileri

- **Resimler:** `.png`, `.jpg`, `.jpeg`, `.webp`, `.gif`, `.svg`, `.psd`, vb.
- **Modelleme Dosyaları:** `.3dm`, `.stl`, `.obj`, `.step`, `.dwg`, `.skp`, `.blend`, `.3mf`, `.gcode`, vb.
- **Program Kısayolları:** `.lnk`, `.url`
- **Belgeler:** `.pdf`, `.docx`, `.xlsx`, `.pptx`, `.txt`, `.md`, vb.
- **Videolar / Müzik / Arşivler / Kurulum Dosyaları**

> Hedef klasörler varsayılan olarak Masaüstü'nde oluşturulur ve Ayarlar penceresinden her kategori için ayrı ayrı değiştirilebilir.

---

## Kurulum ve Geliştirme

### Gereksinimler
- **Node.js** 20+
- **Windows 10/11** (Windows sistem eylemleri ve görev çubuğu konumu için)

### Çalıştırma

```bash
# 1. Depoyu klonlayın
git clone https://github.com/motorhan/desktop-cat-organizer.git
cd desktop-cat-organizer

# 2. Bağımlılıkları yükleyin
npm install

# 3. Uygulamayı başlatın
npm start
```

### Testleri Çalıştırma

```bash
npm test
```

Çekirdek modüller (`organizer.js`, `lines.js`, `actions.js`, `winactions.js`) Electron'dan bağımsız olarak Node.js yerleşik test runner (`node --test`) ile test edilir (26 birim testi).

---

## Kullanım

- **Sol tık (veya `Ctrl+Alt+P`):** Kediyi uyandırır ve eylem menüsünü açar.
- **Sağa/sola sürükle:** Kedinin görev çubuğu üzerindeki yatay konumunu değiştirir.
- **Sağ tık / Tepsi simgesi:** Hızlı toplama, geri alma, ayarlar, göster/gizle, her zaman üstte, başlangıçta çalıştırma ve çıkış.
- **Konuşma balonuna tık:** Balonu kapatır; ekran görüntüsünden sonra kaydedilen dosyayı, toplamadan sonra klasörü açar.

### Yerel Veri Konumları
- **Ayarlar:** `%APPDATA%\Pati\settings.json`
- **Geri alma geçmişi:** `%APPDATA%\Pati\history.json`

---

## Güvenlik Mimarisi

- `contextIsolation: true`, `sandbox: true`, `nodeIntegration: false`
- Katı Content-Security-Policy (inline script ve inline style yasak, `innerHTML` kullanılmaz)
- Uzak ağ istekleri, gezinme, yeni pencere oluşturma ve izin istekleri engelli
- Tüm IPC çağrılarında gönderen ve girdi şema doğrulaması
- Windows eylemleri, kullanıcı metni enjeksiyonuna kapalı sabit PowerShell betikleriyle (`System32\WindowsPowerShell\v1.0`) gizli pencerede çalışır
- Electron Fuse korumaları (`RunAsNode`, `NODE_OPTIONS`, `inspect` kapalı; yalnızca ASAR yüklemesi açık)

---

## Proje Yapısı

```text
pati/
├── package.json
├── NOTES.md                  # Geliştirme notları ve yol haritası
├── src/
│   ├── main.js               # Ana Electron süreci, pencere, tepsi, IPC
│   ├── organizer.js          # Electron'dan bağımsız dosya düzenleme motoru
│   ├── actions.js            # Menü eylem tanımları ve doğrulama
│   ├── winactions.js         # Windows PowerShell eylem köprüsü
│   ├── lines.js              # Kedinin diyalog cümleleri
│   ├── preload-cat.js        # Kedi penceresi preload köprüsü
│   ├── preload-menu.js       # Menü penceresi preload köprüsü
│   ├── preload-settings.js   # Ayarlar penceresi preload köprüsü
│   ├── assets/               # Uygulama ve tepsi simgeleri
│   └── renderer/             # Kedi (SVG/CSS), menü ve ayarlar arayüzü
└── test/                     # Node.js birim testleri
```

---

## Lisans

Bu proje [MIT Lisansı](LICENSE) altında açık kaynak olarak sunulmaktadır.
