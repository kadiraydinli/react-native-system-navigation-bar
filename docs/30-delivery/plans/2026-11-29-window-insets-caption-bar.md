# Plan: Window insets info + caption bar style (v3.1.0)

- Tarih: 2026-11-29
- Branch: `feat/window-insets-caption-bar`
- Hedef sürüm: **3.1.0** (minor, geriye dönük uyumlu)
- Durum: Onaylandı (2026-11-29). Kararlar K1–K12 ve S1–S3 önerildiği gibi, keywords eklenecek.

---

## 1. Amaç

Foldable, büyük ekran ve desktop windowing araştırmasından çıkan iki özelliği eklemek:

1. **Window insets bilgisi.** Sistem çubuklarıyla ilgili ve `react-native-safe-area-context`'in **vermediği** inset'leri JS'e açmak: `tappableElement`, `systemGestures`, `mandatorySystemGestures`, `captionBar`, `displayCutout` (bounding rect'leriyle), tamlık için de `statusBars` / `navigationBars`. Bir tek seferlik getter ve bir değişim listener'ı olacak. Inset'ler rotation, fold/unfold, taskbar göster/gizle ve desktop windowing'e geçişte değişir.
2. **Caption bar stili.** Desktop windowing / connected display'deki caption (header) bar'ın görünümünü `WindowInsetsController.APPEARANCE_TRANSPARENT_CAPTION_BAR_BACKGROUND` ve `APPEARANCE_LIGHT_CAPTION_BARS` ile kontrol etmek (API 35). Bunu mevcut `setBarStyle` / appearance koduyla aynı semantikte ve aynı native yoldan yapmak.

Başlıktaki API, safe-area-context'in birleşik kenar padding'ini **tekrar etmeyecek**. Odak, o kütüphanenin vermediği bilgide: "bu bar dokunulabilir mi?", "jest bölgesi nerede?", "caption bar'daki sistem butonları nerede?".

## 2. Kapsam / kapsam dışı

### Kapsam
- `getWindowInsets(): Promise<WindowInsetsInfo>`: tek seferlik okuma.
- `addWindowInsetsListener(listener): WindowInsetsSubscription`: değişim bildirimi.
- `setCaptionBarAppearance(options)`: caption bar arka plan şeffaflığı ve ikon stili.
- Android implementasyonu (minSdk 24 … compileSdk 36), her API seviyesinde güvenli davranış.
- iOS: no-op / belgelenmiş sıfır değerler.
- Jest testleri, example app'te iki yeni demo kartı, README bölümleri.

### Kapsam dışı
- Birleşik "safe area" padding'i (safe-area-context'in işi).
- `ime` inset'leri ve klavye animasyonu (sistem çubuğu değil, ayrıca `react-native-keyboard-controller` var).
- `*IgnoringVisibility` varyantları (bkz. Açık soru S2).
- `setSystemGestureExclusionRects` (caption bar'a interaktif UI koymak için gerekir ama view bazlı bir API, ayrı bir birim).
- Rounded corners, `systemOverlays`, `getPrivacyIndicatorBounds`, `DisplayShape`.
- Bir React hook'u (`useWindowInsets`). README'de 8 satırlık örnek olarak verilecek (bkz. Karar K6).
- Jetpack WindowManager `FoldingFeature` / hinge bilgisi (system UI değil, ayrı bir kütüphanenin işi).
- `android/build.gradle` değişikliği. **Hiç dokunulmayacak** (bkz. K9).

## 3. Mevcut kodun denetimi

| Dosya | Durum | Bu birimle ilgisi |
| --- | --- | --- |
| `src/NativeSystemNavigationBar.ts` | 13 Promise metotlu codegen `Spec`, `TurboModuleRegistry.get` (null olabilir) | Yeni 4 metot eklenecek. Event için spec'e **EventEmitter property eklenmeyecek** (K4). |
| `src/index.tsx` | `native?.x() ?? Promise.resolve(fallback)` deseni, `warnOnce`, `asBoolean`, deprecated alias'lar, default export objesi | Yeni fonksiyonlar default export'a eklenecek. Mevcut fonksiyonlara dokunulmayacak. |
| `src/__tests__/index.test.tsx` | Native modül `jest.mock` ile tam mock'lanıyor, her metot bir `jest.fn` | Mock objesine yeni 4 metot eklenmeli, yoksa yeni testler `undefined is not a function` verir. |
| `src/__tests__/without-native-module.test.tsx` | Native `null` iken her şeyin resolve ettiğini doğruluyor | Yeni metotların fallback'leri buraya eklenecek. |
| `android/src/main/java/com/systemnavigationbar/SystemNavigationBarModule.kt` | 264 satır. `withWindow(promise){}` UI thread + tek seferlik settle. `applyBarAppearance` API 31+ (`SDK_INT > R`) platform `window.insetsController.setSystemBarsAppearance(appearance, mask)`, aksi halde compat. Lifecycle listener veya `invalidate` yok. | Darboğaz dosya. Yeni mantık **yeni Kotlin dosyalarına** taşınacak, modül sadece delege edecek (bkz. §9). `applyBarAppearance` **değiştirilmeyecek**. Mask'i sadece status/nav bitlerini kapsadığı için caption bitlerini zaten bozmaz. |
| `android/.../SystemNavigationBarPackage.kt` | `BaseReactPackage`, `isTurboModule = true` | Değişiklik yok. |
| `android/build.gradle` | `androidx.core:core-ktx:1.16.0`, compileSdk 36, minSdk 24 | Değişiklik yok. `WindowInsetsCompat.Type.*` 1.5.0'dan beri var. `getBoundingRects` compat'ı 1.18 istiyor, onun yerine platform API'si kullanılacak (K9). |
| `ios/SystemNavigationBar.mm` | Android metotları `resolve(nil)` stub. Getter'lar platform doğrusunu döndürüyor (`isEdgeToEdgeEnabled` → YES, `getBarColor` → `#00000000`). `NSObject` subclass'ı, `SpecBase` değil. | 4 yeni stub. Codegen protokolü bütün spec metotlarını istediği için **zorunlu**, yoksa iOS derlemesi kırılır. |
| `README.md` | Her metot `### \`name(args)\`` + ts imzası + açıklama + örnek. "Platform support", "Android 15+ and edge-to-edge", "iOS and the home indicator", FAQ bölümleri var. | Yeni bölümler (K8). |
| `example/src/App.tsx` | `Section` kartları, `run()` hata yakalayıcı, `StatusLine`, `ToggleRow`, `Chip` bileşenleri | 2 yeni kart (K7). |
| `example/android` | `targetSdkVersion = 36`, `edgeToEdgeEnabled=true`, `configChanges` rotation/screenSize/smallestScreenSize/screenLayout içeriyor | QA için uygun: rotation/fold'da Activity yeniden yaratılmıyor, inset değişimi listener'dan gelmeli. |
| `package.json` | peer `react-native >=0.76.0`, codegenConfig `SystemNavigationBarSpec`, release-it + conventional-changelog | Sadece `keywords` (opsiyonel, docs görevi). CHANGELOG'u release-it üretiyor. |

**RN tarafında çakışma riski (doğrulandı):** RN 0.88 `StatusBar` translucent modu decor view'a doğrudan listener koyuyor:
`node_modules/react-native/ReactAndroid/src/main/java/com/facebook/react/views/view/WindowUtil.kt:76` → `decorView.setOnApplyWindowInsetsListener { v, insets -> … }`, `:86` → `setOnApplyWindowInsetsListener(null)`.
Decor view'a kendi `OnApplyWindowInsetsListener`'ımızı koyarsak RN'inkini (veya uygulamanınkini) ezeriz, RN de bizimkini `null` ile siler. Bu yüzden listener-setter yolu kullanılamaz (K5).

## 4. Doğrulanmış harici davranış

| Konu | Doğrulanan davranış | Kaynak |
| --- | --- | --- |
| `WindowInsets.Type.captionBar()` | API 30. "window header / title bar provided by the system for window decorations and management controls". `systemBars()` caption'ı içerir, `displayCutout`'u içermez. | https://developer.android.com/reference/android/view/WindowInsets.Type |
| `tappableElement()` | API 30. "Apps should inset its tappable elements by at least this amount… may be smaller than systemBars if the system bars let through clean taps". Compose tablosu: "For transparent navigation bars with gesture navigation, some app elements can be tappable through the system navigation UI." Yani gesture nav'da alt `tappableElement` ≈ 0, 3-button'da nav bar yüksekliği. | aynı + https://developer.android.com/develop/ui/compose/system/insets |
| `systemGestures()` / `mandatorySystemGestures()` | API 30. systemGestures: sistem jestlerinin önceliği olan alan (back kenarları, home). Exclusion rect'lerle kısmen alınabilir. mandatory: "cannot be overridden or opted out". Android 10+'da alt (home) + sol/sağ (back) inset'leri var. | Type ref + https://developer.android.com/develop/ui/views/layout/edge-to-edge |
| `navigationBars()` + taskbar | "system UI bars on the left, right, or bottom side… describing the taskbar or navigation icons. These can change at runtime based on the user's preferred navigation method and interacting with the taskbar." | https://developer.android.com/develop/ui/compose/system/insets |
| Taskbar stash'te `tappableElement` | Launcher3 commit'lerine göre taskbar stash'lenince tappable inset 0'a iniyor, gesture nav tappable'ı override ediyor. **Resmi doküman değil**, QA'de doğrulanacak. | Launcher3 (Trebuchet) fork commit'leri, web araması (gitlab.e.foundation …/android_packages_apps_Trebuchet) |
| `displayCutout()` | API 30 type. `WindowInsets#getDisplayCutout()` API 28. Dispatch sırasında `LAYOUT_IN_DISPLAY_CUTOUT_MODE_DEFAULT` ise `getDisplayCutout()` null dönebilir, type yine doğru değeri verir. | Type ref + https://developer.android.com/reference/android/view/WindowInsets |
| `DisplayCutout.getBoundingRects()` | API 28. "at most one non-functional area per edge", boş rect dönmez, piksel. | https://developer.android.com/reference/android/view/DisplayCutout |
| `WindowInsets.getBoundingRects(int)` | **API 35**. Rect'ler pencere çerçevesine kırpılır, koordinatlar `getFrame()`'e göre (pencere ekranın neresinde olursa olsun). `getFrame()` API 35. | https://developer.android.com/reference/android/view/WindowInsets (getBoundingRects, getFrame) |
| `WindowInsetsCompat.getBoundingRects` | androidx.core **1.18.0**. API ≤35'te inset'ten türetilmiş yaklaşık değer. Kütüphane 1.16.0'da, yani kullanılamaz (gradle değişikliği gerekir). | https://developer.android.com/reference/androidx/core/view/WindowInsetsCompat |
| `WindowInsetsCompat.getInsets` | 1.5.0. "When running on devices with API Level 29 and before, the returned insets are an approximation." | aynı |
| `APPEARANCE_TRANSPARENT_CAPTION_BAR_BACKGROUND` | **API 35**, değer `128 (0x80)`. "Makes the caption bar transparent." | https://developer.android.com/reference/android/view/WindowInsetsController |
| `APPEARANCE_LIGHT_CAPTION_BARS` | **API 35**, değer `256 (0x100)`. "When APPEARANCE_TRANSPARENT_CAPTION_BAR_BACKGROUND is set, changes the foreground color of the caption bars so that the items… can be read clearly on light backgrounds." Yani şeffaf arka plan olmadan görünür etkisi yok. | aynı |
| `setSystemBarsAppearance(appearance, mask)` | API 30. Mask dışındaki bitler korunur. `getSystemBarsAppearance()` API 30. | aynı |
| Desktop windowing header | "All apps running in desktop windowing have a header bar, even in immersive mode." Önce transparent flag, sonra `captionBar` inset'i ile yükseklik. Sistem kendi butonlarını içeriğin üstüne çizmeye devam eder. Butonlardan kaçınmak için `getBoundingRects()` (Android 15). Caption bölgesindeki input varsayılan olarak sürükleme için sistemde. | https://developer.android.com/develop/adaptive-apps/guides/support-desktop-windowing |
| Immersive + caption | "In desktop windowing mode, the system-drawn caption bar is always visible at the top of the window, even for game apps in immersive mode." | https://developer.android.com/develop/ui/views/layout/edge-to-edge |
| safe-area-context ne veriyor | API 30+: `statusBars | displayCutout | navigationBars | captionBar` birleşimi, tek `EdgeInsets`. API <30: `systemWindowInset*`. tappable/gesture/rect yok. Değişimi `ViewTreeObserver.OnPreDrawListener` + diff ile yakalıyor (attach/detach'te ekle/çıkar). | https://raw.githubusercontent.com/AppAndFlow/react-native-safe-area-context/main/android/src/main/java/com/th3rdwave/safeareacontext/SafeAreaUtils.kt, …/SafeAreaProvider.kt |
| Codegen `EventEmitter` (Android/iOS) | 0.76.0'da var: `@react-native/codegen@0.76.0/lib/generators/modules/GenerateModuleJavaSpec.js` `EventEmitterTemplate` → `emit<Name>()` + `mEventEmitterCallback`. ObjC'de `…SpecBase` + `setEventEmitterCallback`. `react-native@0.76.0/Libraries/Types/CodegenTypes.js` `export type EventEmitter<T>`. | unpkg.com @0.76.0 dosyaları |
| Codegen TS parser, nitelikli ad | `getTypeAnnotationName` **0.76–0.79'da `TSQualifiedName` desteklemiyor** (yalnızca `typeName.name`). 0.80+'da `typeName.right.name`. Yani `CodegenTypes.EventEmitter<T>` yazımı 0.76–0.79 tüketicilerinde codegen'i kırar. Kök `CodegenTypes` export'u da 0.80'de geldi. | `@react-native/codegen@{0.76.9,0.77.0,0.78.0,0.79.0}` vs `@0.80.0` `lib/parsers/typescript/parser.js` (unpkg), lokalde `node_modules/@react-native/codegen/lib/parsers/typescript/parser.js:60-66` |
| Deep import tipi | RN 0.88 `package.json` exports: `"./Libraries/*": { "types": null, … }`. Repo `tsconfig.json` `react-native-strict-api` koşulunu kullanıyor, yani `import type {EventEmitter} from 'react-native/Libraries/Types/CodegenTypes'` bu repoda typecheck'ten geçmez. | `node_modules/react-native/package.json` exports, `tsconfig.json` |
| iOS'ta event emitter callback'i | `ObjCTurboModule::setEventEmitterCallback` önce `respondsToSelector:@selector(setEventEmitterCallback:)` kontrol ediyor. `SpecBase`'den türemeyen modülde no-op. | `node_modules/react-native/ReactCommon/react/nativemodule/core/platform/ios/ReactCommon/RCTTurboModule.mm:961-967` |
| Legacy device event | `ReactContext.emitDeviceEvent(String, Object)` hem 0.76.0'da hem 0.88'de var. JS'te `DeviceEventEmitter` kökten export. | `node_modules/react-native/ReactAndroid/src/main/java/com/facebook/react/bridge/ReactContext.java:166`, unpkg `react-native@0.76.0/…/ReactContext.java:162`, `node_modules/react-native/types_generated/index.d.ts:99` |
| `invalidate()` | `BaseJavaModule.invalidate()` override edilebilir. | `node_modules/react-native/ReactAndroid/src/main/java/com/facebook/react/bridge/BaseJavaModule.java:93` |

## 5. Kararlar

Her kararda önerilen seçenek **kalın**.

### K1: Insets API'sinin şekli ve adlandırma
- **A: `getWindowInsets()` tek bir `WindowInsetsInfo` objesi döner. Alan adları Android `WindowInsets.Type` adlarının birebir aynısı (`statusBars`, `navigationBars`, `captionBar`, `tappableElement`, `systemGestures`, `mandatorySystemGestures`, `displayCutout`). Ek alanlar: `displayCutoutRects`, `captionBarRects`, `visible`.**
- B: Tip başına ayrı getter (`getTappableElementInsets()` …). Çok sayıda bridge çağrısı ve tutarsız snapshot.
- C: Semantik adlar (`tappableBar`, `gestureZones` …). Android dokümanıyla eşleşmez, öğrenme maliyeti artar.

Gerekçe: Tek snapshot atomik, adlar resmi dokümana birebir map'leniyor. Combined `safeArea` alanı bilerek yok.

### K2: px mi dp mi?
- **A: dp (float, yuvarlanmamış). Dönüşüm `com.facebook.react.uimanager.PixelUtil.toDIPFromPixel` ile, RN layout'unun kullandığı yoğunlukla aynı.**
- B: px ham. JS'te `PixelRatio.get()` ile bölmek gerekir, RN'in geri kalanıyla tutarsız.
- C: dp + `pixelRatio` alanı. Gereksiz, `PixelRatio.get()` zaten var.

### K3: Bounding rect'ler
- **A: `displayCutoutRects` ve `captionBarRects`: `{ x, y, width, height }[]`, dp, pencereye göre (RN root koordinatları). API 35+: platform `android.view.WindowInsets#getBoundingRects(type)` (`decorView.rootWindowInsets`). API 28–34: cutout için `DisplayCutout.getBoundingRects()`, caption için `[]`. API <28: ikisi de `[]`.**
- B: AndroidX `WindowInsetsCompat.getBoundingRects`. core 1.18 gerekir, gradle değişikliği demek, reddedildi.
- C: Rect yok. Desktop header kullanım senaryosu (sistem butonlarından kaçınma) kaybolur.

Şekil RN'in `LayoutRectangle` (`x,y,width,height`) konvansiyonuna uyuyor.

### K4: Event'ler JS'e nasıl taşınacak (peer RN ≥0.76)?
- A: Codegen `EventEmitter` property'si (`readonly onWindowInsetsChange: CodegenTypes.EventEmitter<…>`). **0.76–0.79 codegen'i `CodegenTypes.X` nitelikli adını tanımıyor**, tüketicinin build'i kırılır. Deep import (`react-native/Libraries/Types/CodegenTypes`) parser'da çalışır ama bu repoda typecheck'ten geçmez (`types: null`). Spec dosyasında yerel `type EventEmitter<T> = …` alias'ı teorik olarak tüm versiyonlarda çalışabilir ama 0.76–0.79 parser'ında doğrulanmadı. Codegen'in ürettiği Java base sınıfı değişir, tüketici tarafında risk.
- **B: Legacy device event: Kotlin `reactApplicationContext.emitDeviceEvent(EVENT_NAME, map)`, JS `DeviceEventEmitter.addListener(EVENT_NAME, …)`. Native gözlemci, spec'e eklenen açık `startWindowInsetsUpdates()` / `stopWindowInsetsUpdates()` metotlarıyla, JS tarafında referans sayılarak açılıp kapanır.** 0.76–0.88'de doğrulanmış API'ler, spec'te sadece düz `void` metotları var, codegen riski yok.
- C: `NativeEventEmitter(native)` + spec'te `addListener(eventName: string): void` / `removeListeners(count: number): void`. B ile aynı taşıma, fazladan iki boilerplate metot ve iOS'ta `NativeEventEmitter` uyarısı riski getiriyor.

Not: v4'te peer floor ≥0.80 olursa A'ya geçiş düşünülebilir. Event adı sabit ve iç detay: `RNSystemNavigationBarWindowInsetsChange`.

### K5: Decor view'da inset değişimini nasıl dinleriz (ezmeden)?
- A: `ViewCompat.setOnApplyWindowInsetsListener(decorView)`. RN `WindowUtil.kt:76/86` ve uygulama listener'larıyla çakışır, mevcut listener'ı okuyup zincirlemenin public yolu yok. **Reddedildi.**
- **B: `decorView.viewTreeObserver.addOnPreDrawListener` (her zaman `true` döner). Her pre-draw'da `ViewCompat.getRootWindowInsets(decorView)` okunur, API 28+'da önce platform `WindowInsets` referans/`equals` karşılaştırması, sonra snapshot data class diff'i yapılır, sadece değiştiyse emit edilir.** safe-area-context'in kullandığı yöntemin aynısı. Root insets, dispatch sırasında RN'in değiştirdiği kopya değil, ham değerler.
- C: Decor'a görünmez bir child view ekleyip onun listener'ını kullanmak. Uygulamanın view hiyerarşisine müdahale ediyor, consumed inset'leri görebiliyor. Reddedildi.

Yaşam döngüsü: gözlemci `LifecycleEventListener`'dır. `onHostResume`'da current Activity değiştiyse eski decor'dan sökülüp yenisine takılır. `onHostDestroy`'da ve modül `invalidate()`'inde sökülür. Söküm her seferinde `decorView.viewTreeObserver` üzerinden yapılır (`isAlive` kontrolüyle), çünkü cache'lenmiş observer geçersiz olabilir. Activity'ye `WeakReference` tutulur. Bağlanma anında baseline snapshot alınır (o an emit edilmez, bkz. K6).

### K6: Listener API'sinin şekli
- **A: `addWindowInsetsListener(listener: (insets: WindowInsetsInfo) => void): WindowInsetsSubscription`. `{ remove(): void }` döner (RN `addEventListener` konvansiyonu). Sadece değişimde çağrılır. İlk değer için `getWindowInsets()` kullanılır. İlk abonede native `start`, son `remove`'da `stop` çağrılır. `remove()` idempotent.**
- B: Abone olunca native mevcut değeri hemen emit eder. Native zaten açıksa 2. abone bunu alamaz, tutarsız.
- C: A + `useWindowInsets()` hook'u. Kütüphanede şu an hook yok, React import'u ve test yüzeyi getirir. README'de örnek snippet olarak verilecek (Açık soru S3).

Abonelik tipi yerel olarak tanımlanır (`{ remove(): void }`), RN `EventSubscription` tipine bağımlılık yoktur.

### K7: Caption bar stili mevcut `setBarStyle` ile nasıl entegre olur?
- A: `setBarStyle(style, 'caption')`, yani `SystemBar` union'ına `'caption'` eklemek. `SystemBar` `hide/show/setBarColor`'da da kullanılıyor ve oralarda anlamsız. `'both'`'un caption'ı kapsayıp kapsamayacağı belirsizleşir (kapsarsa mevcut kullanıcıların desktop'taki davranışı değişir). Üstelik light-caption flag'i şeffaf arka plan olmadan görünür değil.
- **B: Ayrı metot `setCaptionBarAppearance({ transparentBackground?: boolean; style?: BarStyle })`. `BarStyle` tipini ve semantiğini paylaşır (`'dark'` = koyu ikon = `APPEARANCE_LIGHT_CAPTION_BARS` set, `'light'` = açık ikon = flag temiz), `setBarStyle` ile aynı native yolu kullanır (platform `insetsController.setSystemBarsAppearance(appearance, mask)`). Sadece verilen anahtarların bitleri mask'e girer, diğerleri korunur.**
- C: A + ayrı `setCaptionBarTransparent(enabled)`. İki çağrı, iki kavram, aynı hedef.

Mevcut `applyBarAppearance` **değiştirilmez/taşınmaz**. Mask'i yalnız `LIGHT_STATUS_BARS | LIGHT_NAVIGATION_BARS` olduğu için caption bitlerini bozmaz, bu yüzden regresyon riski yok. API <35'te resolve no-op. Platform controller henüz null ise (decor attach olmadan önce) uygulama `decorView` attach olunca yapılır (`addOnAttachStateChangeListener`, tek sefer) ve promise hemen resolve olur. Bu, mevcut `applyBarAppearance`'ın "early call sessizce no-op olmasın" niyetiyle aynı.

Spec'te parametreler mevcut `setBarColor(style: 'none' …)` sentinel konvansiyonuyla string: `setCaptionBarAppearance(style: string /* 'light'|'dark'|'none' */, background: string /* 'transparent'|'opaque'|'none' */)`. JS tarafı `undefined` alanları `'none'`'a çevirir.

### K8: iOS ve native-yok dönüş değerleri
- **A: `getWindowInsets()` iOS'ta ve native modül yokken "sıfır snapshot" döner: bütün `Insets` 0, rect dizileri `[]`, `visible` alanlarının hepsi `false`. iOS native `resolve(nil)` döner, JS `null`'ı aynı `EMPTY_WINDOW_INSETS` sabitine map'ler (tek kaynak). `start/stop/setCaptionBarAppearance` iOS'ta `resolve(nil)` / no-op. Listener iOS'ta hiç çağrılmaz.**
- B: iOS'ta `safeAreaInsets`'i map'lemek. safe-area-context'i kopyalar, Android alan semantiğiyle eşleşmez.
- C: iOS'ta reject. "Hiçbir metot platform kontrolü gerektirmez" sözünü bozar.

Android'de Activity yoksa `getWindowInsets` mevcut `withWindow` ile tutarlı olarak `E_NO_ACTIVITY` reject eder. Root insets henüz yoksa (decor attach öncesi) sıfır snapshot resolve eder.

### K9: Bağımlılık / gradle
- **A: Değişiklik yok. `WindowInsetsCompat.Type.*` core 1.5+'ta (mevcut 1.16.0). API 35 sembolleri compileSdk 36 ile derlenir, `Build.VERSION.SDK_INT >= VANILLA_ICE_CREAM` kontrolüyle çağrılır.**
- B: core-ktx 1.18'e yükseltmek (compat `getBoundingRects`). Tüketicinin bağımlılık çözümünü değiştirir, owner kısıtına aykırı.
- C: Jetpack WindowManager eklemek. Yeni native bağımlılık, kapsam dışı.

### K10: `visible` alanı
- **A: `visible: { statusBars: boolean; navigationBars: boolean; captionBar: boolean }`, `WindowInsetsCompat.isVisible(type)` ile. Bu kütüphanenin `hide/setImmersive` özellikleriyle doğal eşleşme. API <30'da yaklaşık, caption `false`.**
- B: Yok. Gizli bar ile "bar yok" ayırt edilemez.
- C: Bütün tipler için. tappable/gesture için anlamsız.

### K11: Example app kartları
- **A: Özellik başına bir kart (toplam 2), mevcut `Section` / `StatusLine` / `ToggleRow` / `Chip` bileşenleriyle.**
- B: Mevcut "Status" kartına eklemek. Kart şişer, canlı listener'ı göstermek zorlaşır.
- C: Kart yok. QA'yi zorlaştırır.

### K12: README düzeni
- **A: API bölümüne iki yeni alt başlık: `setBarStyle`'dan hemen sonra `### setCaptionBarAppearance(options)`, `getNavigationMode`'dan sonra `### getWindowInsets()` ve `### addWindowInsetsListener(listener)`. Ardından yeni üst bölüm `## Window insets: what this adds to safe-area-context` (alan tablosu, API seviyesi notları, 3-button vs gesture vs taskbar, desktop header tarifi, hook snippet'i). "Platform support" ve "iOS and the home indicator" paragraflarına birer cümle, FAQ'ye bir soru ("Neden `tappableElement.bottom` 0?").**
- B: Ayrı `docs/` sayfası. README tek kaynak olma geleneğini bozar.
- C: Sadece API alt başlıkları. Neyin safe-area-context'ten farklı olduğu kaybolur.

## 6. Açık sorular (varsayımla ilerlenir)

| # | Soru | Varsayım |
| --- | --- | --- |
| S1 | Caption bar API adı `setCaptionBarAppearance` mı, `setCaptionBarStyle` mı? | `setCaptionBarAppearance` (iki boyut: arka plan + ikon, platform terimi "appearance"). |
| S2 | `*IgnoringVisibility` (özellikle `navigationBars` / `tappableElement`) eklensin mi? Immersive moddaki uygulamalar için yararlı. | 3.1'de yok, talep gelirse 3.2. Şema genişletmeye açık. |
| S3 | `useWindowInsets()` hook'u 3.1'de olsun mu? | Hayır, README snippet'i. |
| S4 | Event, değeri dp'de yuvarlanmış mı gönderilsin? | Yuvarlanmaz (RN layout float dp kullanıyor). Diff px bazında yapılır, yani yuvarlama gürültüsü olmaz. |
| S5 | Taskbar'ın stash/unstash'te `tappableElement` davranışı resmi değil. | QA'de ölçülüp README'de "gözlemlenen davranış" olarak yazılır, sözleşme olarak yazılmaz. |
| S6 | Codegen `EventEmitter`'a 0.80+ için koşullu geçiş? | Hayır, tek yol (K4-B). v4 notu. |

## 7. Global kısıtlar

- **Breaking change yok.** Mevcut 13 spec metodunun imzası, mevcut public fonksiyonların imzası/default'ları/davranışı ve deprecated alias'lar aynı kalır. Mevcut testler **değiştirilmeden** geçmeli (sadece mock objesine yeni anahtarlar eklenir).
- `android/build.gradle`, `SystemNavigationBarPackage.kt`, `*.podspec` değişmez. Yeni native bağımlılık yok.
- Mevcut Kotlin fonksiyonlarının gövdeleri (özellikle `applyBarAppearance`, `withWindow`) değişmez. Modüle yalnızca yeni `override`'lar, bir `invalidate()` override'ı ve yeni nesnelere delege eden alanlar eklenir.
- Her yeni API her API seviyesinde (24–36) güvenli: API kontrolü olmadan API 30+/35+ sembolü çağrılmaz. Reject yalnızca `E_NO_ACTIVITY` (mevcut desenle aynı) ve geçersiz argüman (`E_INVALID_ARGUMENT`) için.
- iOS'ta yeni metotlar no-op / sıfır snapshot. `ios/SystemNavigationBar.mm` superclass'ı değişmez.
- Peer `react-native >=0.76.0` korunur. Spec'te yalnızca 0.76 codegen'inin desteklediği tipler (düz metot, string/boolean, Promise, obje alias'ı).
- Commit'ler Conventional Commits, **Claude/Co-Authored-By trailer'ı yok** (owner kuralı).
- Prettier/ESLint/TS strict (`noUncheckedIndexedAccess`, `verbatimModuleSyntax`) temiz. `yarn typecheck && yarn lint && yarn test` her görev sonunda yeşil.
- Build/emülatör çalıştırma QA aşamasında owner tarafından (veya ayrı QA görevinde) yapılır.

## 8. Paylaşılan sözleşme (ilk iner: Görev 0)

### 8.1 Codegen spec eklemeleri: `src/NativeSystemNavigationBar.ts`

```ts
// Appended to the existing file; existing declarations unchanged.

export type NativeInsets = {
  top: number;
  right: number;
  bottom: number;
  left: number;
};

export type NativeRect = {
  x: number;
  y: number;
  width: number;
  height: number;
};

export type NativeWindowInsets = {
  statusBars: NativeInsets;
  navigationBars: NativeInsets;
  captionBar: NativeInsets;
  tappableElement: NativeInsets;
  systemGestures: NativeInsets;
  mandatorySystemGestures: NativeInsets;
  displayCutout: NativeInsets;
  displayCutoutRects: NativeRect[];
  captionBarRects: NativeRect[];
  statusBarsVisible: boolean;
  navigationBarsVisible: boolean;
  captionBarVisible: boolean;
};

export interface Spec extends TurboModule {
  // …existing 13 methods unchanged…

  /** Resolves null on iOS; JS maps null to EMPTY_WINDOW_INSETS. */
  getWindowInsets(): Promise<NativeWindowInsets | null>;
  /** Starts the decor-view observer; emits WINDOW_INSETS_EVENT on change. */
  startWindowInsetsUpdates(): void;
  stopWindowInsetsUpdates(): void;
  /**
   * style: 'light' | 'dark' | 'none'; background: 'transparent' | 'opaque' | 'none'.
   * 'none' leaves that flag untouched. No-op below API 35 and on iOS.
   */
  setCaptionBarAppearance(style: string, background: string): Promise<void>;
}
```

> Not: `visible` native'de düz alanlar olarak gelir (codegen'de iç içe obje de desteklenir, ama düz alanlar Kotlin `WritableMap` kurulumunu basitleştirir). JS bunları `visible` objesine toplar.

### 8.2 Public tipler ve imzalar: `src/index.tsx` (+ `src/windowInsets.ts`)

```ts
export type Insets = { top: number; right: number; bottom: number; left: number };
export type InsetsRect = { x: number; y: number; width: number; height: number };

export type WindowInsetsInfo = {
  /** All values in dp, relative to the app window. */
  statusBars: Insets;
  navigationBars: Insets;
  captionBar: Insets;
  tappableElement: Insets;
  systemGestures: Insets;
  mandatorySystemGestures: Insets;
  displayCutout: Insets;
  displayCutoutRects: InsetsRect[];
  captionBarRects: InsetsRect[];
  visible: { statusBars: boolean; navigationBars: boolean; captionBar: boolean };
};

export type WindowInsetsListener = (insets: WindowInsetsInfo) => void;
export type WindowInsetsSubscription = { remove: () => void };

export type CaptionBarAppearanceOptions = {
  transparentBackground?: boolean;
  style?: BarStyle; // 'light' = light icons, 'dark' = dark icons (same as setBarStyle)
};

getWindowInsets(): Promise<WindowInsetsInfo>;
addWindowInsetsListener(listener: WindowInsetsListener): WindowInsetsSubscription;
setCaptionBarAppearance(options: CaptionBarAppearanceOptions): Promise<void>;
```

### 8.3 Sabitler (Görev 0, `src/windowInsets.ts` iskeleti içinde export)

```ts
export const WINDOW_INSETS_EVENT = 'RNSystemNavigationBarWindowInsetsChange';
export const EMPTY_WINDOW_INSETS: WindowInsetsInfo; // all zeros, [] rects, visible all false (frozen)
```
Kotlin karşılığı: `WindowInsetsObserver.EVENT_NAME = "RNSystemNavigationBarWindowInsetsChange"`.

### 8.4 Kotlin iskeleti (Görev 0)

`SystemNavigationBarModule.kt`'ye eklenen kısım (mevcut kod aynı kalır):

```kotlin
private val insetsObserver = WindowInsetsObserver(reactApplicationContext)

override fun getWindowInsets(promise: Promise) = withWindow(promise) { window ->
  WindowInsetsReader.read(window) // WritableMap
}
override fun startWindowInsetsUpdates() = insetsObserver.start()
override fun stopWindowInsetsUpdates() = insetsObserver.stop()
override fun setCaptionBarAppearance(style: String, background: String, promise: Promise) =
  withWindow(promise) { window -> CaptionBarAppearance.apply(window, style, background) }
override fun invalidate() { insetsObserver.dispose(); super.invalidate() }
```

Yeni dosyalar Görev 0'da derlenebilir stub olarak açılır (Görev B/C doldurur):
- `WindowInsetsReader.kt`: `object WindowInsetsReader { fun read(window: Window): WritableMap; fun snapshot(view: View): WindowInsetsSnapshot? }` + `data class WindowInsetsSnapshot` + `fun WindowInsetsSnapshot.toWritableMap(): WritableMap`
- `WindowInsetsObserver.kt`: `class WindowInsetsObserver(ctx: ReactApplicationContext) : LifecycleEventListener { fun start(); fun stop(); fun dispose() }`
- `CaptionBarAppearance.kt`: `object CaptionBarAppearance { fun apply(window: Window, style: String, background: String) }`

iOS (`ios/SystemNavigationBar.mm`, Görev 0): `getWindowInsets` → `resolve(nil)`, `startWindowInsetsUpdates` / `stopWindowInsetsUpdates` → boş gövde, `setCaptionBarAppearance:background:resolve:reject:` → `resolve(nil)`.

## 9. Paralel dosya sahipliği

Tek Kotlin modül dosyası darboğaz olduğu için Görev 0 modüle yalnızca delegasyon satırlarını ekler. Sonrasında modül dosyasına **kimse dokunmaz**. Bütün mantık yeni dosyalarda.

| Dosya | Görev 0 (lead) | Agent A (JS/TS) | Agent B (Android insets) | Agent C (caption + docs + example) |
| --- | --- | --- | --- | --- |
| `src/NativeSystemNavigationBar.ts` | **sahip** | okur | okur | okur |
| `src/windowInsets.ts` (yeni) | iskelet + sabitler | **sahip** | – | – |
| `src/index.tsx` | – | **sahip** | – | okur |
| `src/__tests__/index.test.tsx` | – | **sahip** (mock'a anahtar ekler) | – | – |
| `src/__tests__/window-insets.test.tsx` (yeni) | – | **sahip** | – | – |
| `src/__tests__/without-native-module.test.tsx` | – | **sahip** | – | – |
| `android/.../SystemNavigationBarModule.kt` | **sahip** (delegasyon) | – | – | – |
| `android/.../WindowInsetsReader.kt` (yeni) | stub | – | **sahip** | – |
| `android/.../WindowInsetsObserver.kt` (yeni) | stub | – | **sahip** | – |
| `android/.../CaptionBarAppearance.kt` (yeni) | stub | – | – | **sahip** |
| `ios/SystemNavigationBar.mm` | **sahip** | – | – | – |
| `example/src/App.tsx` | – | – | – | **sahip** |
| `README.md` | – | – | – | **sahip** |
| `package.json` (`keywords` only) | – | – | – | **sahip** |

Sıra: Görev 0 iner, sonra A, B, C paralel çalışır. C'nin example kartları A'nın public API'sine dayanır ama imzalar §8.2'de sabit olduğu için paralel yazılabilir. Birleştirmeden önce `yarn typecheck` A indikten sonra koşulur.

## 10. Görevler

### Görev 0 (lead): Sözleşme ve iskelet
Dosyalar: `src/NativeSystemNavigationBar.ts`, `src/windowInsets.ts`, `android/.../SystemNavigationBarModule.kt`, `android/.../WindowInsetsReader.kt`, `android/.../WindowInsetsObserver.kt`, `android/.../CaptionBarAppearance.kt`, `ios/SystemNavigationBar.mm`

- [ ] §8.1'deki tipleri ve 4 metodu spec'e ekle. Mevcut satırlara dokunma.
- [ ] `src/windowInsets.ts`: §8.2 tiplerini, `WINDOW_INSETS_EVENT`'i ve `EMPTY_WINDOW_INSETS`'i (`Object.freeze`, iç içe de) export et.
- [ ] Kotlin: §8.4'teki override'ları ve `invalidate()`'i ekle. Üç yeni dosyayı derlenebilir stub olarak aç (`read` boş map, `apply` no-op, observer metotları boş).
- [ ] iOS: 4 stub metot (§8.4).
- [ ] `yarn typecheck && yarn lint && yarn test` (mevcut testler; mock eksikliği yeni metot çağrılmadığı için sorun çıkarmaz).
- [ ] Commit: `feat: add window insets and caption bar contract to the native spec`

### Agent A: JS/TS katmanı
Dosyalar: `src/windowInsets.ts`, `src/index.tsx`, `src/__tests__/window-insets.test.tsx`, `src/__tests__/index.test.tsx`, `src/__tests__/without-native-module.test.tsx`

**A1: getWindowInsets + normalize (önce test)**
- [ ] `index.test.tsx` mock'una `getWindowInsets`, `startWindowInsetsUpdates`, `stopWindowInsetsUpdates`, `setCaptionBarAppearance` ekle (mevcut testler aynen kalır).
- [ ] `window-insets.test.tsx` testleri:
  - native düz alanlı objeyi `visible: {…}` şekline çeviriyor,
  - native `null` → `EMPTY_WINDOW_INSETS`'e eşit (yeni kopya, frozen sabit değil),
  - eksik/bozuk alanlar (`undefined` rect dizisi) `[]` / 0'a iniyor.
- [ ] `without-native-module.test.tsx`: `getWindowInsets()` sıfır snapshot resolve ediyor.
- [ ] Testleri kırmızı gör, sonra `normalizeWindowInsets(native: NativeWindowInsets | null): WindowInsetsInfo` ve `getWindowInsets` yaz.
- [ ] Commit: `feat: add getWindowInsets for system bar, gesture and caption insets`

**A2: addWindowInsetsListener (önce test)**
- [ ] Testler (`DeviceEventEmitter.emit(WINDOW_INSETS_EVENT, payload)` ile):
  - ilk abonelikte `startWindowInsetsUpdates` 1 kez, ikinci abonelikte yine 1 kez (toplam),
  - son `remove()` ile `stopWindowInsetsUpdates` 1 kez, `remove()` iki kez çağrılınca ikinci kez stop yok,
  - listener normalize edilmiş payload alıyor,
  - bir listener'ın throw etmesi diğerini engellemiyor (DeviceEventEmitter davranışı doğrulanır, gerekirse wrapper),
  - native yokken abonelik hata vermiyor ve `remove()` güvenli.
- [ ] `src/windowInsets.ts`'te modül düzeyinde `subscriberCount` ile implement et. `DeviceEventEmitter` `react-native` kökünden import edilir.
- [ ] Commit: `feat: add addWindowInsetsListener for inset changes`

**A3: setCaptionBarAppearance (önce test)**
- [ ] Testler: `{}` → `('none','none')`, `{ style: 'dark' }` → `('dark','none')`, `{ transparentBackground: true }` → `('none','transparent')`, `false` → `'opaque'`, native yok → resolve undefined, parametre verilmezse (untyped çağrı) `('none','none')`.
- [ ] Implement et, default export objesine `getWindowInsets`, `addWindowInsetsListener`, `setCaptionBarAppearance` ekle ve tipleri export et (`Insets`, `InsetsRect`, `WindowInsetsInfo`, `WindowInsetsListener`, `WindowInsetsSubscription`, `CaptionBarAppearanceOptions`).
- [ ] "does not warn for the new API" testine yeni metotları ekle.
- [ ] `yarn typecheck && yarn lint && yarn test`
- [ ] Commit: `feat: add setCaptionBarAppearance for desktop windowing caption bars`

### Agent B: Android insets okuma ve gözlem
Dosyalar: `android/.../WindowInsetsReader.kt`, `android/.../WindowInsetsObserver.kt`

**B1: WindowInsetsReader**
- [ ] `snapshot(decor: View): WindowInsetsSnapshot?`: `ViewCompat.getRootWindowInsets(decor)` null ise null. Tipler `WindowInsetsCompat.Type.*` ile, px `Int` olarak tutulur (diff px'te yapılır).
- [ ] Rect'ler: `SDK_INT >= VANILLA_ICE_CREAM` ise `decor.rootWindowInsets.getBoundingRects(WindowInsets.Type.displayCutout())` ve `…captionBar()`. 28–34'te cutout için `rootWindowInsets.displayCutout?.boundingRects ?: emptyList()`, caption `[]`. <28 ise ikisi de `[]`.
- [ ] `visible`: `isVisible(statusBars/navigationBars/captionBar)`. `SDK_INT < R` ise caption `false`.
- [ ] `toWritableMap()`: `PixelUtil.toDIPFromPixel` ile dp. Anahtarlar §8.1 ile birebir aynı.
- [ ] `read(window)`: snapshot null ise sıfır map (anahtarlar dolu).
- [ ] Commit: `feat(android): read window insets including tappable, gesture and caption types`

**B2: WindowInsetsObserver**
- [ ] `start()`: ref sayacı JS'te tutulduğu için idempotent. `reactContext.addLifecycleEventListener(this)`, UI thread'de current Activity'nin decor'una bağlan.
- [ ] Bağlanma: `OnPreDrawListener` ekle, baseline snapshot al. `onPreDraw`'da API 28+'da `decor.rootWindowInsets` referans/`equals` kısa devre, sonra snapshot diff. Farklıysa `reactContext.emitDeviceEvent(EVENT_NAME, snapshot.toWritableMap())` (`hasActiveReactInstance()` kontrolüyle). Her zaman `true` döner.
- [ ] `onHostResume`: Activity değiştiyse eski decor'dan sök, yenisine bağlan ve **bir kez** emit et (yeni pencerenin inset'leri farklı olabilir). `onHostDestroy`: sök. `onHostPause`: bir şey yapma.
- [ ] `stop()` / `dispose()`: sök, lifecycle listener'ı kaldır. `decor.viewTreeObserver.isAlive` kontrolü. Activity `WeakReference`.
- [ ] Tüm ViewTreeObserver işlemleri `UiThreadUtil.runOnUiThread` içinde.
- [ ] Commit: `feat(android): observe window inset changes without replacing insets listeners`

### Agent C: Caption bar native + example + README
Dosyalar: `android/.../CaptionBarAppearance.kt`, `example/src/App.tsx`, `README.md`, `package.json` (`keywords`)

**C1: CaptionBarAppearance.kt**
- [ ] `style`/`background` doğrulaması: bilinmeyen değerde `IllegalArgumentException` (→ `E_INVALID_ARGUMENT`).
- [ ] `SDK_INT < VANILLA_ICE_CREAM` → return (no-op).
- [ ] appearance/mask: `'dark'` → LIGHT_CAPTION set, `'light'` → temiz, `'transparent'` → TRANSPARENT set, `'opaque'` → temiz, `'none'` → mask dışı. Mask 0 ise return.
- [ ] `window.insetsController` null ise `decorView.addOnAttachStateChangeListener` ile attach'te tek sefer uygula, sonra listener'ı kaldır.
- [ ] Commit: `feat(android): apply caption bar appearance on Android 15 and higher`

**C2: Example app kartları**
- [ ] **"Window insets" kartı:** "Refresh" butonu `getWindowInsets()` çağırıyor. "Live updates" `ToggleRow`'u listener'ı ekleyip `remove()` ediyor. Her inset tipi için bir `StatusLine` (`T/R/B/L` dp, 1 ondalık). Cutout ve caption rect sayısı + ilk rect. `visible` üç boolean. "Updates received: N" sayacı ve son güncellemenin saati. İpucu metni: "Rotate, fold, toggle the taskbar or enter desktop windowing; values update when Live updates is on." Kart unmount'ta abonelik temizleniyor.
- [ ] **"Caption bar (desktop windowing, Android 15+)" kartı:** "Transparent background" `ToggleRow`, `light icons` / `dark icons` `Chip`'leri (`setCaptionBarAppearance`). İpucu: "Only visible in a desktop window; icon style needs a transparent background." Transparent açıkken kartın üstünde/uygulama kökünde `captionBar.top` yüksekliğinde renkli bir şerit çiziliyor ve `captionBarRects` yarı saydam kutularla gösteriliyor (header'ın gerçekten şeffaf olduğunu ve sistem butonlarının yerini görmek için).
- [ ] Commit: `docs(example): add window insets and caption bar demo cards`

**C3: README (docs görevi)**
- [ ] K12'deki düzen: `setCaptionBarAppearance(options)`, `getWindowInsets()`, `addWindowInsetsListener(listener)` alt başlıkları (ts imzası, açıklama, örnek, API seviyesi notları, iOS davranışı).
- [ ] `## Window insets: what this adds to safe-area-context`: alan tablosu (alan / Android tipi / min API / ne zaman işe yarar), "dp, pencereye göre", API 24–29 yaklaşık değer uyarısı, 3-button vs gesture vs taskbar karşılaştırması, desktop header tarifi (transparent + `captionBar.top` + rect'lerden kaçınma + input için `setSystemGestureExclusionRects` notu), `useWindowInsets` snippet'i.
- [ ] "Platform support" ve "iOS and the home indicator" paragraflarına yeni metotları ekle. FAQ: "Why is `tappableElement.bottom` 0 while `navigationBars.bottom` isn't?"
- [ ] `package.json` `keywords`: `window-insets`, `desktop-windowing`, `caption-bar`, `taskbar`.
- [ ] Commit: `docs: document window insets and caption bar appearance`

## 11. QA (cihaz / emülatör, owner veya QA görevi)

Example app (targetSdk 36, edge-to-edge) ile:

| # | Senaryo | Beklenen |
| --- | --- | --- |
| Q1 | Telefon AVD API 35/36, **gesture nav** | `navigationBars.bottom` > 0 (handle), `tappableElement.bottom` == 0, `systemGestures` sol/sağ/alt > 0, `mandatorySystemGestures.bottom` > 0. |
| Q2 | Aynı cihaz, **3-button nav**'a geç (Settings) | Listener tetiklenir. `tappableElement.bottom` == `navigationBars.bottom` > 0, `systemGestures` sol/sağ ≈ 0. |
| Q3 | **Rotation** (portrait → landscape → reverse landscape) | Her adımda tek event. Cutout inset'i ve `displayCutoutRects` doğru kenara geçer. 3-button'da nav bar yan kenara geçer. |
| Q4 | **Tablet AVD (Pixel Tablet) taskbar**, gesture nav: taskbar stash/unstash (long-press) | `navigationBars.bottom` değişimini gözle. `tappableElement`'in stash'te 0 olduğunu ölç (S5). README'yi ölçüme göre yaz. |
| Q5 | Tablet, 3-button + kalıcı taskbar | `tappableElement.bottom` == taskbar yüksekliği. |
| Q6 | **Foldable AVD (Pixel Fold)**: fold ↔ unfold | Event gelir. Değerler yeni ekrana göre (density değişirse dp tutarlı). Activity yeniden yaratılmadan (configChanges) ve yaratılarak (configChanges'ı geçici kaldırarak) iki kez dene: ikincisinde observer yeni Activity'ye bağlanmalı (`onHostResume`). |
| Q7 | **Desktop windowing** (Android 15+ tablet AVD, handle'ı sürükle veya Meta+Ctrl+Down) | `captionBar.top` > 0, `visible.captionBar` true, API 35+'ta `captionBarRects` sistem butonlarını kapsar (x/y pencereye göre). Pencereyi taşı: rect'ler değişmemeli (pencere-göreli). Pencereyi yeniden boyutlandır: event. |
| Q8 | Desktop windowing + `setCaptionBarAppearance({ transparentBackground: true })` | Header şeffaf, demo şeridi görünür. `style: 'dark'` → koyu butonlar, `'light'` → açık. `{ transparentBackground: false }` → sistem header'ı geri gelir. |
| Q9 | Caption bitlerinin korunması | Transparent caption açıkken `setBarStyle('dark')` / `setBarStyle('light','status')` çağır: caption durumu değişmemeli. Tersi: caption çağrısı status/nav ikon stilini değiştirmemeli. |
| Q10 | Immersive + desktop | `setImmersive('sticky')`: caption bar görünür kalır (`visible.captionBar` true), status/nav `visible` false. |
| Q11 | RN `StatusBar translucent` ile çakışma | Example'a geçici `<StatusBar translucent />` + toggle: listener çalışmaya devam eder. RN'in translucent davranışı bozulmaz (içerik status bar altına kayar/kaymaz doğru). |
| Q12 | Eski API seviyeleri: API 24, 28, 29, 30, 34 AVD | Çökme yok. 24–27'de rect'ler `[]`. 28–34'te cutout rect'leri (cutout'lu AVD'de) dolu, caption `[]`. `setCaptionBarAppearance` resolve. |
| Q13 | Listener yaşam döngüsü | Live updates kapalıyken (stop) inset değişiminde event yok. Dev menüden reload: native observer `invalidate` ile sökülür, reload sonrası yeniden abonelik çalışır, çift event yok. |
| Q14 | Performans | Live updates açıkken scroll/animasyon sırasında gereksiz event yok (sayaç sabit kalır). Systrace/Profiler'da pre-draw maliyeti ihmal edilebilir. |
| Q15 | iOS simülatör | `getWindowInsets()` sıfır snapshot, listener hiç tetiklenmez, `setCaptionBarAppearance` resolve, mevcut iOS özellikleri (home indicator) etkilenmez. |
| Q16 | Codegen uyumu | Example (RN 0.88) Android + iOS temiz build. Mümkünse RN 0.76 ile boş bir uygulamada `generateCodegenArtifactsFromSchema` + build (spec'te yalnızca 0.76 uyumlu tipler olduğunu doğrulamak için). |
| Q17 | Regresyon | Mevcut tüm example kartları (hide/show, immersive, bar style, color, divider, flags, iOS) önceki gibi çalışıyor. |

## 12. Edge case'ler

- **Decor attach olmadan çağrı:** `getRootWindowInsets` null → sıfır snapshot. Observer baseline alamazsa ilk geçerli pre-draw'da baseline alır, emit etmez.
- **Activity yok** (background'da başlatma, headless JS): `getWindowInsets` `E_NO_ACTIVITY`. `startWindowInsetsUpdates` sessizce bekler, ilk `onHostResume`'da bağlanır.
- **Activity değişimi / yeniden yaratma:** eski decor'dan söküm + yeniye bağlanma + tek emit. WeakReference sızıntıyı önler.
- **RN reload / bridgeless invalidate:** `invalidate()` → `dispose()`. JS ref sayacı sıfırlanır (modül yeniden yüklenince zaten sıfır).
- **ViewTreeObserver ölü:** söküm/ekleme her zaman `decorView.viewTreeObserver` + `isAlive` ile.
- **Pre-draw spam:** referans/equals kısa devresi + px diff, sadece gerçek değişimde emit.
- **Density değişimi (connected display'e taşıma):** diff px'te ama dp dönüşümü yeni density ile. Density değişip px aynı kalırsa event kaçabilir. Observer `onHostResume` / configuration değişiminde ek bir zorunlu emit yapar (B2'deki "bir kez emit").
- **Cutout modu `DEFAULT` ve landscape:** API 28–34'te `getDisplayCutout()` null olabilir → `displayCutoutRects` `[]`, ama `displayCutout` inset'i doğru (Type üzerinden). README'de belirtilir.
- **Waterfall ekranlar:** waterfall'un bounding rect'i yok (resmi doküman). Kapsam dışı.
- **Caption bitleri ve tema:** Activity yeniden yaratılınca caption appearance sıfırlanır (diğer bütün bar ayarları gibi). README'de "pencere başına; yeniden yaratmada tekrar çağırın" notu.
- **`setCaptionBarAppearance({ style })` transparent olmadan:** platform tanımı gereği görünür etki yok. README'de açıkça belirtilir, hata verilmez.
- **API 30–34 freeform pencereler:** `captionBar` inset'i gelebilir ama rect yok, appearance no-op.
- **Birden çok JS abonesi:** tek native observer, JS fan-out. Bir abonenin throw etmesi diğerlerini etkilememeli.
- **Untyped çağrılar:** `setCaptionBarAppearance()` argümansız veya `null` → `('none','none')` no-op. Bu, mevcut `asBoolean` toleransıyla aynı ruh. `transparentBackground` boolean değilse yok sayılır.
- **iOS:** `DeviceEventEmitter` aboneliği zararsız. Native hiçbir şey emit etmez.
