# Soul Dungeon — Pixel Roguelike Dungeon Shooter

Game bắn súng hầm ngục 2D top-down phong cách pixel art kiểu Soul Knight, viết bằng **TypeScript + Vite + Canvas 2D** (không dùng engine vật lý nặng, tự viết va chạm AABB/circle, object pooling, Web Audio BGM/SFX và hỗ trợ PC + Mobile đa điểm).

---

## 1. Cách chạy & Build

### Chạy phát triển (Dev Server)
```bash
npm install
npm run dev
```
Mở trình duyệt tại địa chỉ Vite hiển thị (mặc định `http://localhost:5173`).

### Build Production & Chơi Offline
```bash
npm run typecheck
npm run build
```
Sau khi build xong trong thư mục `dist/`:
- **Mở trực tiếp không cần server:** mở file `dist/soul-dungeon-offline.html` bằng bất kỳ trình duyệt nào (Chrome, Edge, Safari, Firefox).
- **Hoặc chạy preview chuẩn Vite:**
  ```bash
  npm run preview
  ```

### Đóng gói Desktop (.exe) & Mobile (.ipa)
Workflow GitHub Actions tại `.github/workflows/build-releases.yml` tự động build `SoulDungeon-Windows.exe` (Electron Portable) và `SoulDungeon-iOS.ipa` (Capacitor) khi push lên nhánh `main`.

---

## 2. Điều khiển

### PC / Laptop
- **`W A S D` / Phím mũi tên:** Di chuyển
- **Chuột:** Ngắm bắn (giữ **Chuột trái** để bắn/chém liên tục)
- **Cuộn con lăn chuột (`Scroll`)** hoặc phím **`E`:** Đổi nhanh giữa 2 vũ khí đang cầm
- **`E`:** Mở rương, mua đồ Shop/Máy bán nước, kích hoạt Tượng Buff, nhặt vũ khí, bước vào Cổng chuyển tầng
- **`Space`:** Kích hoạt kỹ năng riêng của nhân vật
- **`1` / `2`:** Dùng Bình Máu (+3 HP) / Bình Năng Lượng (+60 ENG)
- **`Esc`:** Tạm dừng (Pause) & chỉnh âm lượng / tắt tiếng

### Mobile / Cảm ứng (hỗ trợ đa điểm & xoay ngang)
- **Joystick ảo bên trái:** Di chuyển 360°
- **Nút bên phải:** `BẮN` (giữ bắn liên tục, tự ngắm quái gần nhất), `SKILL`, `ĐỔI/E`
- **Nút `II` phía trên:** Mở menu Tạm dừng

---

## 3. Cấu trúc thư mục

```text
src/
├── core/        # gameLoop, input (keyboard/mouse/wheel/touch), camera, audio (BGM + SFX), save, random (seed)
├── data/        # Toàn bộ cấu hình JSON: weapons, enemies, bosses, characters, buffs, upgrades, achievements
├── entities/    # player, enemy, boss, bullet (pool), particle (pool + death ghosts), pickup (bounce physics)
├── scenes/      # menu, select, dungeon, dungeonMap (seeded), room, shop, gameover
└── ui/          # hud, minimap, mobileControls
public/assets/   # Đặt sprite PNG 16x16 hoặc file âm thanh WAV để ghi đè placeholder
```

---

## 4. Hướng dẫn thêm Vũ khí & Quái mới (không cần sửa logic)

### Thêm Vũ khí mới (`src/data/weapons.json`)
Mở `src/data/weapons.json` và thêm 1 object mới vào mảng JSON:

```json
{
  "id": "thunder_rifle",
  "name": "Volt Carbine",
  "category": "gun",
  "subtype": "rifle",
  "rarity": "epic",
  "damage": 7,
  "fireRate": 5.5,
  "energyCost": 2,
  "spread": 5,
  "bulletSpeed": 290,
  "projectileCount": 1,
  "knockback": 55,
  "recoilShake": 1.8,
  "bulletRadius": 2.6,
  "bulletColor": "#00f5d4",
  "bulletLife": 1.1,
  "bounces": 1,
  "pierce": 1,
  "explosiveRadius": 0,
  "freezeDuration": 0,
  "chainLightning": 2,
  "chainRange": 64,
  "spriteKey": "weapon_rifle_epic"
}
```
- `rarity`: `"common"` | `"rare"` | `"epic"` | `"legendary"`
- Các hiệu ứng tùy chọn: `bounces` (nảy tường), `pierce` (xuyên quái), `explosiveRadius` (nổ lan), `freezeDuration` (làm chậm băng theo giây), `chainLightning` + `chainRange` (giật sét lan), `homing` (đạn tự tìm mục tiêu).

### Thêm Quái mới (`src/data/enemies.json`)
Mở `src/data/enemies.json` và thêm 1 object mới:

```json
{
  "id": "frost_wisp",
  "name": "Frost Wisp",
  "behavior": "ranged",
  "flying": true,
  "maxHp": 16,
  "speed": 54,
  "radius": 6,
  "contactDamage": 2,
  "attackDamage": 2,
  "attackCooldown": 1.7,
  "attackRange": 195,
  "preferredDistance": 90,
  "bulletSpeed": 135,
  "bulletColor": "#90e0ef",
  "spriteKey": "enemy_void_bat",
  "coinDrop": 4,
  "energyDrop": 11,
  "knockbackResist": 0.1,
  "minFloor": 2
}
```
- `behavior`: `"chaser"` | `"ranged"` | `"charger"` | `"summoner"` | `"exploder"` | `"radial"` | `"sniper"` | `"spread"`
- `flying: true`: quái bay xuyên qua cột vật cản trong phòng.
- `minFloor`: tầng tối thiểu quái bắt đầu xuất hiện (`1`, `2`, `3`).

### Thay Sprite / Âm thanh thật
Đặt file `.png` (16x16) vào `public/assets/sprites/<spriteKey>.png` hoặc `.wav` vào `public/assets/audio/<sfx>.wav`, sau đó liệt kê tên file tương ứng trong `src/data/assetsManifest.ts`.
