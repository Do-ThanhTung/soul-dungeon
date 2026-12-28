# Soul Dungeon — Pixel Roguelike Dungeon Shooter (Full Soul Knight Edition)

Game bắn súng hầm ngục góc nhìn từ trên xuống (Top-Down 2D Pixel Art Roguelike) lấy cảm hứng từ **Soul Knight**, xây dựng bằng **TypeScript + Vite + Canvas 2D** (không dùng engine nặng, tự viết va chạm AABB/Circle, object pooling 60+ FPS, hỗ trợ cả PC/Laptop và Mobile 360×640 dọc/ngang).

---

## 1. Cách chạy & đóng gói

### Chạy môi trường phát triển (Dev Server)
```bash
npm install
npm run dev
```
Mở đường dẫn hiển thị trên terminal (mặc định `http://localhost:5173`).

### Build Production & mở trực tiếp không cần server
```bash
npm run build
```
Lệnh build tạo ra:
- `dist/index.html` — bản production chuẩn (chạy preview bằng `npm run preview`).
- **`dist/soul-dungeon-offline.html`** — bản đóng gói **1 file HTML duy nhất** (tự động sinh bởi `scripts/build-offline.mjs`), có thể **nhấp đúp mở thẳng bằng trình duyệt (`file://`)** mà không cần cài server!

### Kiểm tra TypeScript
```bash
npm run typecheck
```

---

## 2. Điều khiển

### PC / Laptop
| Phím / Thao tác | Chức năng |
|---|---|
| `W A S D` hoặc Phím mũi tên | Di chuyển nhân vật / Mech / Thú cưỡi |
| Di chuột | Ngắm 360° |
| Giữ Chuột trái | Bắn súng / Chém cận chiến / Bắn pháo Mech |
| **Cuộn con lăn chuột** | **Chuyển đổi nhanh giữa 2 vũ khí đang cầm** |
| `Space` | Kích hoạt kỹ năng riêng nhân vật (có vòng cooldown & tiêu NL) |
| `E` | Tương tác NPC / Cổng / Rương / Shop / Tượng / Bàn thờ / Nhặt hoặc Đổi vũ khí |
| `F` | Ghép 2 vũ khí cùng loại & cùng độ hiếm lên bậc cao hơn (100%) |
| `1` / `2` | Dùng Bình Máu (+3 HP) / Bình Năng Lượng (+60 NL) |
| `Esc` | Tạm dừng (Pause) & chỉnh âm lượng |

### Mobile (Cảm ứng đa điểm Pointer Events — Chuẩn 360×640 dọc & 640×360 ngang)
- **Joystick ảo bên trái:** Di chuyển mượt, độc lập `pointerId`.
- **Cụm nút bên phải:** `BẮN` (giữ), `SKILL` (có vòng cooldown), `ĐỔI/E` (tương tác / đổi vũ khí), nút `II` tạm dừng.
- Vừa di chuyển vừa bắn vừa bấm kỹ năng đồng thời không xung đột.

---

## 3. Đã làm (Tiến độ hoàn thiện Bước 1 → Bước 4)

- [x] **Bước 1:** Vòng lặp game delta-time 60 FPS, va chạm AABB/Circle, camera lerp + rung màn hình, bản đồ phòng khóa/mở cửa.
- [x] **Bước 2:** Hệ thống độ hiếm vũ khí (nảy, xuyên, nổ, băng, điện), quái bay & đa hành vi, sinh hầm ngục theo Seed, Minimap, Shop giữa tầng, Buff tượng thần.
- [x] **Bước 3:** Nhạc nền BGM loop 3 chủ đề + SFX Web Audio API (nút tắt tiếng, thanh âm lượng, autoplay-safe), Save/Load `localStorage` + auto-save + xóa save, cuộn chuột đổi vũ khí, Điểm + Combo + BXH Top 5, chuyển cảnh fade, hiệu ứng chết/rơi đồ, đóng gói HTML offline.
- [x] **Bước 4 — Hệ thống Soul Knight đầy đủ:**
  - [x] **Kiến trúc Data-Driven:** `src/data/characters.ts`, `src/data/skills.ts`, `src/data/weapons.ts`, `src/data/pets.ts`, `src/data/modes.ts`, `src/data/enemies.ts`, `src/data/achievements.ts`.
  - [x] **Menu chọn nhân vật kiểu Soul Knight:** Lưới 2 cột (dọc 360×640) / 4 cột (ngang & PC), chân dung pixel animation idle 2 frame, viền theo độ hiếm, trạng thái `locked / owned / selected / NEW`, hộp thoại xác nhận mở khóa bằng Gem, báo "Không đủ gem", bảng chi tiết + đổi Skin (2 skin/nhân vật đồng bộ cả menu lẫn trong trận), nút Ngẫu nhiên.
  - [x] **16 nhân vật & 16 kỹ năng hoạt động thật** (animation, VFX, âm thanh riêng, vòng cooldown, tốn NL).
  - [x] **7 chế độ chơi** truyền tham số vào cùng 1 game loop (`Classic`, `Badass`, `Boss Rush`, `Trial`, `Endless`, `Daily Challenge`, `Hardcore`) + **8 Biến thể (Modifiers)**.
  - [x] **37 vũ khí** chia 6 độ hiếm (`common`, `green`, `blue`, `purple`, `orange`, `red`), chọn 1 trong 3 khi mở rương, ghép 2 vũ khí cùng loại cùng độ hiếm lên bậc cao 100%.
  - [x] **8 Pet** có HP riêng, tự đánh/nhặt đồ, hồi sinh sau mỗi tầng, 2 skin/pet và 8 nội tại riêng.
  - [x] **Sảnh (Hub) tương tác trực tiếp** + 3 NPC (Hướng dẫn viên thoại chạy chữ, Thương nhân, Người làm vườn), Bàn đá, Rương đá, Máy nâng cấp, Chuồng Pet, Xưởng Mech (2 Mech) & Thú cưỡi (2 Mount), Vườn 3 ô lớn theo ngày thực tế.
  - [x] **5 Boss riêng biệt** (2–3 phase + telegraph), phòng đặc biệt (Rương 1/3, Shop, Boss, Thử thách, Phòng ẩn phá tường nứt), Bẫy gai, Bàn thờ đổi máu lấy Gem, Chìa khóa, Bình máu/NL.
  - [x] **16 Thành tựu + Codex (Sổ tay Quái/Boss/Vũ khí/Pet)** + **Save Version 2** tự động migrate từ Save v1 không mất dữ liệu + Object Pool (`BulletPool` 420, `EnemyPool` 64, `EffectsPool`).
- [x] **Bước 5 — Animation & Game Feel chuẩn Soul Knight:**
  - [x] Tích hợp **SoulKnight Anim Pack** (`src/core/animation.ts`, `public/assets/sprites/sk_<id>_sheet.png`, `public/assets/atlases/sk_<id>.atlas.json`) cho đủ 16 nhân vật: idle 8–10 frame, run 8–9 frame, dead, bonus skill (`berserker`, `swordmaster`, `assassin`, `elf`), tự động fallback về sprite thủ tục khi thiếu file.
  - [x] Đồng bộ animation mượt ở **Menu chọn nhân vật**, **Sảnh Hub** và **trong trận Dungeon** (kèm hỗ trợ `sk_enemy_<type>` cho quái).
  - [x] **Game Feel:** Hit-stop 0.05s (chống dồn 0.1s), hit flash trắng đúng dáng sprite ~60ms, knockback 6–10px, rung màn hình phân cấp (2–4px bắn/nổ, 6.5px trúng đòn), bóng ellipse dưới chân, bụi chân chạy/dash, số sát thương trắng/vàng crit/đỏ, muzzle flash 2 frame + vỏ đạn rơi, nhặt đồ pop glow, hoạt ảnh chết 0.4s + quái chết squash, squash & stretch, camera lerp êm.
  - [x] **Môi trường:** 4 biến thể gạch sàn theo hash, decal ngẫu nhiên (vết nứt, rêu, xương, nến, dây leo), bóng tường đổ 4px, đèn đuốc nhấp nháy radial gradient, cửa trượt mở mượt 0.25s.
  - [x] **Offline HTML:** `scripts/build-offline.mjs` tự động nhúng base64 toàn bộ 16 sprite sheet & atlas JSON vào `dist/soul-dungeon-offline.html` để chạy trực tiếp bằng `file://`.

- [x] **Bước 6 — Soul Knight 8.9.0 Full Real Data & Sprite Pack:**
  - [x] **Dữ liệu thật 100% từ JSON gốc (`src/data/*.json` & `public/data/*.json`):** `42 nhân vật / 815 skin / 1073 vũ khí`, `58 Pet`, `31 Mount`, bộ kỹ năng gốc đầy đủ theo từng nhân vật, hỗ trợ song ngữ **Tiếng Việt (`vi`) / Tiếng Anh (`en`)** (`src/core/i18n.ts`).
  - [x] **Sprite Atlas Loader dùng chung (`src/core/atlas.ts`):** `loadAtlas(url)` cache theo URL (không load lại mỗi frame), cắt frame `(x, y, w, h)` và căn chuẩn tâm ô cell Unity `(x0..x0+wx, y0..y0+wy)` chân chạm đáy ô, hỗ trợ sprite hiệu ứng skin `__*` (`shield`, `ball`, `skill_0..2_effect`) và fallback mượt về sprite cũ nếu thiếu sheet.
  - [x] **Menu chọn Nhân vật & Skin chuẩn Soul Knight (`src/scenes/select.ts`):** Grid 42 nhân vật cuộn mượt (sprite `skin_0` + tên `vi/en` + icon khoá `🔒`), trang chi tiết hiển thị đủ các skill gốc + hàng ngang các skin (`1..39` skin/nhân vật) bấm xem live preview, nút `^ Chọn` / `Đã chọn`, lưu vào `SaveManager` v3.
  - [x] **Màn hình chọn Chế độ chơi riêng (`src/scenes/modeSelect.ts`) + Pet + Mount:** 10 chế độ (`Normal`, `Badass`, `Boss Rush`, `Trial`, `Origin`, `Season`, `Endless`, `Daily Challenge`, `Hardcore`, `Multiplayer Co-op Placeholder`), 58 Pet có HP/ATK & sprite thật, 31 Mount hiển thị sprite thật.
  - [x] **Weapon Codex 1073 mục (`src/scenes/menu.ts`):** Đầy đủ 1073 vũ khí, lọc theo category & tìm kiếm tên `vi/en`/ID, hiển thị mô tả `intro` và sprite vũ khí thật; vũ khí rơi trong trận lọc bỏ các ID đặc biệt (`transform_`, `mount_`, `ring_`, `weapon_pet_`, `weapon_skill_`).

---

## 4. Danh sách nội dung hiện có (Soul Knight 8.9.0 Pack)

### 16 Nhân vật (`src/data/characters.ts` & `src/data/skills.ts`)
1. **Hiệp Sĩ (`knight`)** — 0 Gem | HP 6, Khiên 4, NL 180, Crit 5% | *Song Súng* (8s bắn 2 đường song song, cd 20s)
2. **Sát Thủ Bóng Tối (`rogue`)** — 800 Gem | HP 5, Khiên 3, NL 170, Crit 15% | *Lộn Né* (bất tử 0.5s xuyên đạn, cd 10s)
3. **Pháp Sư (`wizard`)** — 1200 Gem | HP 4, Khiên 3, NL 260, Crit 5% | *Tam Cầu Phép* (3 cầu bay quanh tự bắn, cd 18s)
4. **Tiên Tộc (`elf`)** — 1500 Gem | HP 5, Khiên 3, NL 200, Crit 20% | *Tập Trung* (4s làm chậm thời gian + crit x2, cd 22s)
5. **Luyện Đan Sư (`alchemist`)** — 2000 Gem | HP 5, Khiên 4, NL 200, Crit 5% | *Bình Độc Nổ* (ném 3 bình độc/nổ DoT, cd 16s)
6. **Kỹ Sư (`engineer`)** — 2500 Gem | HP 6, Khiên 5, NL 200, Crit 5% | *Đặt 2 Tháp Súng* (20s tự bắn, cd 25s)
7. **Thích Khách (`assassin`)** — 3000 Gem | HP 5, Khiên 4, NL 180, Crit 25% | *Ẩn Thân Đoạt Mệnh* (tàng hình + lao tới crit x2, cd 14s)
8. **Tu Sĩ (`priest`)** — 3500 Gem | HP 5, Khiên 4, NL 240, Crit 5% | *Thánh Quang Hồi Phục* (+3 HP + xóa đạn quanh, cd 20s)
9. **Ma Cà Rồng (`vampire`)** — 4000 Gem | HP 6, Khiên 4, NL 200, Crit 10% | *Đàn Dơi Hút Máu* (hồi máu theo sát thương, cd 18s)
10. **Thánh Kỵ Sĩ (`paladin`)** — 4500 Gem | HP 8, Khiên 6, NL 180, Crit 5% | *Khiên Thánh* (chặn toàn bộ đạn 2s, cd 30s)
11. **Cuồng Chiến (`berserker`)** — 5000 Gem | HP 7, Khiên 3, NL 160, Crit 10% | *Cuồng Nộ Huyết Chiến* (-1 HP, dmg x2 + bất tử 3s, cd 25s)
12. **Druid (`druid`)** — 5500 Gem | HP 6, Khiên 4, NL 220, Crit 5% | *Dây Leo Trói Buộc* (trói quái 3s trong vùng, cd 18s)
13. **Tử Linh Sư (`necromancer`)** — 6000 Gem | HP 5, Khiên 4, NL 240, Crit 5% | *Triệu Hồi Lính Xương* (2 lính xương bắn 15s, cd 26s)
14. **Đạo Sĩ (`taoist`)** — 6500 Gem | HP 6, Khiên 4, NL 220, Crit 10% | *Kiếm Khí Hộ Thể* (xoay quanh người phản đạn, cd 20s)
15. **Người Sói (`werewolf`)** — 7000 Gem | HP 7, Khiên 4, NL 200, Crit 15% | *Hóa Sói Cuồng Dã* (8s cào cận chiến siêu nhanh, cd 24s)
16. **Kiếm Khách (`swordmaster`)** — 7500 Gem | HP 6, Khiên 5, NL 200, Crit 20% | *Tam Hướng Kiếm Khí* (3 sóng kiếm chữ V xuyên đạn, cd 15s)

### 37 Vũ khí (`src/data/weapons.ts`)
- **Common (6):** Kiếm Gỗ, Súng Lục Cũ, Súng Săn, Cung Gỗ, Giáo Sắt, Súng Liên Thanh.
- **Green (6):** Dao Găm, Súng Đôi, Nỏ Cổ, Súng Điện, Búa Chiến, Súng Ngắn 2 Nòng.
- **Blue (6):** Súng Độc, Cung Băng, Laze Laser, Kiếm Lửa, Súng Phá, Nỏ Đa Mũi.
- **Purple (8):** Súng Bắn Tỉa, Súng Trường Nòng Kép, Kiếm Bóng Tối, Sách Phép Lửa, Sách Phép Băng, Bomb Điều Khiển, Khẩu Sét, Thương Rồng.
- **Orange (6):** Súng Plasma, Đại Kiếm, Súng Hỏa Tiễn, Súng Laze Vô Cực, Cung Tinh Tú, Búa Sấm.
- **Red (5):** Kiếm Soul, Súng Hủy Diệt, Súng Hư Không, Quyền Trượng Nguyên Tố, Song Đao Vô Hạn.

### 8 Pet (`src/data/pets.ts`)
Mèo (nhặt gem gần), Chó (+10% tốc chạy), Thỏ (tự nhặt coin/item), Rồng Con (bắn cầu lửa), Sói Con (+15% dmg cận chiến), Phượng Hoàng (hồi 1 HP khi chết 1 lần/tầng), Người Máy (chắn 1 đạn mỗi 10s), Quỷ Nhỏ (nhặt gem +20% gem).

### 7 Chế độ chơi (`src/data/modes.ts`)
Classic (3×5 tầng), Badass (+50% HP/DMG + chọn Modifier), Boss Rush (8 boss liên tiếp + hồi 30% máu), Thử Thách Trial (1 phòng 3 đợt, cấm bình máu), Vô Tận Endless, Daily Challenge (seed/tướng/3 modifier cố định theo ngày), Hardcore (1 mạng, thưởng Gem x2).

### 5 Boss (`src/data/enemies.ts`)
Vua Yêu Tinh, Người Khổng Lồ Hắc Diện, Băng Long Cổ Đại, Chúa Tể Tinh Không, Tử Thần Hư Không.

---

## 5. Hướng dẫn thêm nội dung mới (Data-Driven)

### Thêm nhân vật mới
1. Thêm kỹ năng mới vào `SKILLS` trong `src/data/skills.ts`.
2. Thêm object nhân vật (gồm 2 `skins`) vào `RAW_CHARACTERS` trong `src/data/characters.ts`.
3. Thêm mẫu pixel art vào `HERO_TEMPLATES` trong `src/core/spritesStep4.ts` (game tự sinh frame idle thứ 2).

### Thêm vũ khí mới
Mở `src/data/weapons.ts`, thêm 1 phần tử vào mảng `RAW_WEAPONS`:
```ts
{
  id: 'frost_blade',
  name: 'Kiếm Hàn Băng',
  weaponClass: 'melee',
  rarity: 'orange',
  damage: 19,
  energy: 1,
  rate: 0.42,
  spread: 0,
  bulletSpeed: 240,
  critChance: 22,
  knockback: 110,
  pierce: 2,
  range: 220,
  price: 62,
  tags: ['melee', 'ice'],
  description: 'Chém phóng sóng băng đóng băng quái.',
  freezeDuration: 1.2,
  bulletColor: '#4cc9f0',
  meleeRange: 36,
  meleeArc: 140
}
```
Vũ khí sẽ tự xuất hiện trong Rương 1/3, Shop, Codex và Lò ghép vũ khí!

### Thêm Pet mới
1. Thêm Pet (gồm 2 `skins`) vào `PETS` trong `src/data/pets.ts`.
2. Thêm lưới pixel vào `PET_GRIDS` trong `src/core/spritesStep4.ts`.
3. Nếu có nội tại mới, nối thêm nhánh `passiveId` trong `src/entities/pet.ts` hoặc `src/scenes/dungeon.ts`.

### Thêm Chế độ chơi mới
Thêm 1 entry vào `GAME_MODES` trong `src/data/modes.ts` (`id`, `name`, `floors`, `enemyHpScale`, `enemyDamageScale`, `bossEvery`, `modifiers`, `rewardMul`, `rules`). Màn hình Cổng Hầm Ngục trong `src/scenes/hub.ts` sẽ tự động hiển thị thẻ chế độ và truyền thẳng vào `DungeonScene`.

### Thêm Boss mới
1. Thêm cấu hình Boss vào `BOSSES` trong `src/data/enemies.ts` (`id`, `name`, `biome`, `maxHp`, `patternSet`, `spriteKey`...).
2. Thêm sprite 16×16 (render 32×32) vào `src/core/spritesStep4.ts`.
3. Thêm biến thể pattern tấn công (nếu cần) trong `executePattern()` của `src/entities/boss.ts`.

### Thêm NPC mới vào Sảnh (Hub)
Mở `src/scenes/hub.ts`, thêm sprite NPC vào `src/core/spritesStep4.ts`, đăng ký 1 mục mới trong mảng `this.interactables` (tọa độ `x, y`, `label`, hàm `action()` mở modal hoặc thoại chạy chữ) và vẽ sprite đó trong `HubScene.render()`.

### Thêm Thành tựu mới
Mở `src/data/achievements.ts`, thêm 1 object vào mảng `ACHIEVEMENTS` (`id`, `name`, `description`, `metric`, `target`, `rewardGems`, `color`). `SaveManager.checkAchievements()` sẽ tự động theo dõi, trao thưởng Gem và hiển thị trên Menu & Game Over.
