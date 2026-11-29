# QA: Window insets + caption bar (v3.1.0)

- Tarih: 2026-11-29
- Branch: `feat/window-insets-caption-bar`
- Plan: `../plans/2026-11-29-window-insets-caption-bar.md` §11
- Build: example app release (JS gömülü), Android `app-release.apk` (arm64-v8a), iOS Release simülatör build

## Kurulum

| Cihaz | Ayrıntı |
| --- | --- |
| Android telefon | AVD `Pixel_9_Pro_API_37`, Android 17 (`android-37.0;google_apis`), 1280x2856 @480dpi |
| Android tablet | AVD `Pixel_Tablet_API_37`, Android 17, 2560x1600 @320dpi |
| Android katlanır | AVD `Pixel_9_Pro_Fold_API_37`, Android 17, iç/dış ekran 390dpi |
| iOS | Simülatör "iPhone Duo" (iOS 27.2, katlanır) |

Notlar:
- Eski `cmdline-tools` 19.0, `android-37.0` imajları için AVD hedefini `android-0` yazıyor. Bu yüzden emülatör HVF'yi kapatıp açılışta takılıyordu. Çözüm: `cmdline-tools` 23.0 (eskisi `latest-19.0` olarak duruyor) veya AVD `.ini`'de `target=android-37`.
- Tablette masaüstü pencere modu varsayılan olarak kapalı. Açmak için: `adb root`, `setprop persist.wm.debug.desktop_mode_enforce_device_restrictions false`, (`settings put global enable_freeform_support 1`, `force_resizable_activities 1`), yeniden başlatma, ardından `input keycombination KEYCODE_META_LEFT KEYCODE_CTRL_LEFT KEYCODE_DPAD_DOWN`.

## Sonuçlar

| # | Senaryo | Sonuç | Kanıt (ölçülen) |
| --- | --- | --- | --- |
| Q1 | Telefon, gesture nav | ✅ | navigationBars.bottom 24, tappableElement.bottom 0, systemGestures 64/30/32/30, mandatory.bottom 32 |
| Q2 | Telefon, 3 tuşlu nav'a geçiş | ✅ | Tek güncelleme. navigationBars.bottom 48 = tappableElement.bottom 48, systemGestures sol/sağ 0 |
| Q3 | Döndürme 0→1→3→0 | ✅ | Her adımda tek güncelleme. Nav bar ve cutout doğru kenara geçiyor, rect'ler de |
| Q4 | Tablet taskbar, gesture nav | ✅ | Gizli: navigationBars.bottom 32, tappableElement.bottom 0. Sabit: ikisi de 56, tek güncelleme. Kısa kaydırmayla açılan geçici taskbar inset'i değiştirmiyor. S5 doğrulandı |
| Q5 | Tablet, 3 tuşlu + kalıcı taskbar | ✅ | navigationBars.bottom 56 = tappableElement.bottom 56. systemGestures sol/sağ 30 kalıyor (tablette) |
| Q6 | Katlanır: katla ↔ aç | ✅ (not) | Değerler yeni ekrana göre doğru (iç 851.7dp genişlik, dış 443.1dp). Her geçişte **2** güncelleme geliyor (ara durum + son). README'ye not eklendi. **Activity yeniden yaratılan varyant** (manifest'ten size configChanges geçici olarak kaldırıldı): 7 yeniden yaratmada değerler doğru, her değişimde tek güncelleme, çökme yok |
| Q7 | Masaüstü pencere | ✅ | captionBar.top 48, visible.captionBar true. 2 caption rect (ilki 0,0,84x48, pencereye göre). Pencere taşıma: rect'ler aynı, güncelleme yok. Yeniden boyutlama: tek güncelleme |
| Q8 | setCaptionBarAppearance | ✅ | Şeffaf açık: header şeffaf, demo şeridi görünüyor. light → beyaz, dark → koyu butonlar. Şeffaf kapalı: sistem header'ı geri geliyor |
| Q9 | Caption bitleri bağımsız | ✅ | setBarStyle caption bitlerini değiştirmiyor, caption çağrıları status/nav bitlerini değiştirmiyor |
| Q10 | Immersive + masaüstü | ✅ (zayıf) | captionBar visible true, status/nav false. Masaüstü penceresi zaten bar'larla çakışmadığı için immersive'in etkisi ayrıca kanıtlanamadı |
| Q11 | RN `StatusBar translucent` | n/a | Example'da bu toggle yok |
| Q12 | Eski API seviyeleri | ✅ | **API 24**: çökme yok, rect'ler boş, captionBar 0, döndürmede güncelleme. **API 28** (yapay cutout): cutout rect dolu, yatayda cutout kenarı navigationBars'a sayılıyor (AndroidX yaklaşımı, README'ye eklendi). Gesture/tappable türleri 29 altında 0 değil, yaklaşık (README düzeltildi). 29/30/34 kapsam dışı bırakıldı (owner kararı) |
| Q13 | Listener yaşam döngüsü | ✅ | Kapalıyken güncelleme yok. Açılınca 1 ilk çağrı + her değişimde 1. Arka plan/ön plan değişimsiz: güncelleme yok. Arka planda değişim: dönüşte 1 güncelleme. Force-stop + relaunch temiz. Dev menü reload release build'de test edilemedi |
| Q14 | Performans | ✅ | 20 hızlı kaydırmada sayaç sabit kaldı |
| Q15 | iOS | ✅ | Sıfır snapshot, döndürme ve açma/katlamada güncelleme yok, caption çağrıları hatasız. Home indicator ve gesture defer çalışıyor |
| Q16 | RN 0.76 uyumu | ✅ (düzeltmeyle) | RN 0.76.9: codegen yeni spec'i üretiyor, iOS derleniyor, tsc geçiyor. **Android derlenmiyordu** (main'de de vardı): `ReactModuleInfo` isimli argümanları (0.76'da `_name`…) ve Kotlin 1.9'da atamayla biten lambda. Düzeltildi (`3ab8cb1`), 0.76.9 + Kotlin 1.9.25 ve 0.88'de derleme doğrulandı |
| Q17 | Regresyon (eski kartlar) | ✅ | Hide/show, 3 immersive mod, ikon stili, renkler (Android 17'de beklenen no-op), divider, flag'ler, Status kartı |

Çökme yok. Hiçbir cihazda `FATAL` veya `ReactNativeJS` hatası yok.

## Düzeltmeler (QA sonrası)

- Example: RN `<StatusBar barStyle>` her render'da status bar stilini geri yazıp `setBarStyle('light')`'ı eziyordu. Example'da kaldırıldı, tema stili `setBarStyle` ile ayarlanıyor. README'ye SSS eklendi.
- Example: dar pencerede `mandatorySystemGestures` satırı taşıyordu. Etiket artık alt satıra kayıyor.
- Kütüphane: RN 0.76 / Kotlin 1.9 derleme hatası (Q16).
- README: API 29 altı gesture/tappable değerleri ve API 28 cutout notu (Q12).
- README: bir geçişin birden fazla güncelleme üretebileceği notu (Q6).

## Açık kalanlar

- API 29, 30, 34 cihaz testi (owner kararıyla kapsam dışı; 24 ve 28 aynı kod yollarını kapsıyor).
- `onHostResume` ile yeni Activity'ye yeniden bağlanma yolu doğrudan denenmedi: example'ın aboneliği remount'ta yenilendiği için her yeni Activity taze `start()` ile bağlandı.
- Gözlem: 3 tuşlu nav'a ilk geçişte Activity bir kez yeniden yaratıldı ve ilk `getWindowInsets()` eski değeri döndürdü. Live updates düzeltti. README zaten önce abone olmayı öneriyor.

## Kanıtlar

Ekran görüntüleri yerel scratchpad'de (repoya girmez): `qa/android-phone/`, `qa/android-tablet/`, `qa/ios/`.
README GIF'leri: `screenshots/window-insets.gif` (telefon, nav modu değişimi), `screenshots/caption-bar.gif` (tablet, masaüstü pencere).
