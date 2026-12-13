# 第四轮：保留 C 海水构图，调整鱼的造型

2026-10-13。负责人认可第三轮 C 上下海水，但认为鱼太扁，希望比较几何和卡通等更多鱼样式。四版均从第三轮 C 原图进行内置图像编辑，重点保留背景构图/蓝色，仅换中央鱼和展示编号。生成结果不是逐像素背景保真保证。

- [01：饱满几何](fish-01-concept-v1.png)
- [02：折纸切面](fish-02-concept-v1.png)
- [03：克制图形角色](fish-03-concept-v1.png)
- [04：低浮雕体积](fish-04-concept-v1.png)

编辑输入为 ../round-3/fish-C-concept-v1.png。内置图像生成/编辑工具，各版独立调用，原始生成图及前轮均保留。未替换 App 图标、头像或主题；尚未选择最终鱼造型/正式图标。展示留白/编号、图标裁切和小尺寸需选定后处理。

## 完整编辑提示词

每版使用下面的共用约束加对应鱼造型提示。背景不透明；无 CLI、API key、新依赖或原图覆盖。

### 共用约束

Use case: precise-object-edit / logo-brand exploration. Input image 1 is the EDIT TARGET, the owner's preferred C icon presentation. Make a focused edit: replace ONLY the central fish, and change the small letter below the tile to the requested concept number. Preserve the approved background EXACTLY: the same rounded-square tile dimensions and position, the same light-blue upper ocean band, white middle channel, deep-blue lower ocean band, exact two fine white flowing refraction strokes, their curves, boundaries, palette and spacing. Preserve outer white presentation margin. Do not add bubbles, objects, texture, scenery, water effects, new waves or new colors. Do not redesign the background.
The owner likes this design composition but says the central fish is too flat and thin. Explore a fuller, more distinctive blue fish, more dimensional/structured without turning into a ball or a Nemo character. Retain two clear white body bands as a fish identity cue, blue/white palette with small dark-blue eye and original left-facing orientation. KEEP THE FISH IN THE CENTRAL WHITE CHANNEL. It should occupy a similar width but about 25–40% greater vertical presence than the original narrow fish; no touching/clipping outside the tile or hiding the ocean bands. Adult independent-design-studio taste, strong recognizability, precise negative space and restraint.
Avoid: gigantic eyes, eye sparkles, smile, mouth, eyebrows, chubby sphere, baby/cartoon-movie proportions, literal Nemo face, detailed fin rays, realistic fish anatomy, aquatic clipart, green/teal/turquoise, orange, purple, extra words, wordmark, watermark. Do not reproduce a film character. The four variants must have genuinely different fish structures, not just color changes.

### 01 鱼造型提示

FISH VARIANT 01 — FULLER GEOMETRIC MARK. Replace the thin spindle with a substantial compact geometric fish, about 2:1 body proportion. Construct a broad blue quadrilateral body with a gently arched back, angled/blunt head and a slightly fuller belly; clean mostly straight cut edges with only modest corner easing, not an oval blob. Two wide WHITE slightly angled bands cut across the blue body but it remains visually cohesive rather than disjointed strips. Short trapezoidal/diamond tail and one small integrated angular dorsal wedge; tiny deep-blue dot eye, no mouth. Flat solid medium pool blue with one darker-blue geometric fin plane, no gradients. It should feel structural and sturdy, not slender/flat or cartoonish. Change the label below tile to "01".

### 02 鱼造型提示

FISH VARIANT 02 — SCULPTURAL ORIGAMI FISH. A compact left-facing fish sculpted from 5–6 carefully proportioned folded-paper planar facets: broad head/body, an angular folded tail, one small fin. Medium and deep BLUE facets create actual visual volume via plane changes, not a chopped-up flat fish. Two white bands wrap around the folded planes coherently. Distinctive modernist origami geometry with asymmetric folds and clear silhouette, about 2.1:1 body length/height, no long needle shape. Tiny pin-dot eye, no face expression. Sharp precision and a subtle isometric depth cue, yet legible as an app mark; no drop shadow, no background relighting. Change label below tile to "02".

### 03 鱼造型提示

FISH VARIANT 03 — RESTRAINED GRAPHIC CHARACTER. A slightly fuller, lively fish halfway between a geometric logo and an original cartoon: substantial irregular body, angled front, subtly curved back and belly, one small trapezoidal flipper and a broad angular fan tail. Left-facing, two bold white bands with a slightly playful irregular rhythm. One SMALL dark-blue oval eye WITHOUT white sclera or sparkle, NO mouth/eyebrows. Personality comes from asymmetrical silhouette, fin placement and a subtly rising pose, not facial expressions. Deliberate bold two-tone blue flat-color design, not kawaii, not a film-style clownfish, not fat round or cute baby. Adult art-book illustration taste, about 2.1:1 body proportion. Change label below tile to "03".

### 04 鱼造型提示

FISH VARIANT 04 — LOW-RELIEF VOLUME. A cohesive, compact geometric left-facing blue fish with two broad white bands, a short diamond tail, an angled nose and one very small dark-blue eye. About 2.1:1 body length/height, subtly squared-off robust proportions, NOT a round chubby mascot. Give ONLY THE FISH restrained matte low-relief depth, like a finely made blue-and-white molded enamel/art-design object: gentle beveled side plane, very subtle controlled shading within the blue and white bands, not glossy gradients, not realistic 3D movie style. One small angular integrated fin, NO mouth and no large eyes. Background remains exactly flat and unchanged, no projected shadow or reflective water. Sculptural but graphic, elegant and readable. Change label below tile to "04".

