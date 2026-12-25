# Soul Dungeon — Pixel Art Top-Down Dungeon Shooter Roguelike

Game roguelike bắn súng hầm ngục 2D góc nhìn từ trên xuống theo phong cách pixel art (tile `16x16`, scale nguyên, 60 FPS), viết bằng **TypeScript + Vite + Canvas 2D** không dùng engine nặng.

## Chạy nhanh trên trình duyệt
```bash
npm install
npm run dev
```

Build production:
```bash
npm run build
```

## Tải bản đóng gói Windows (`.exe`) & iOS (`.ipa`)
Mỗi lần push lên nhánh `main`, GitHub Actions (`.github/workflows/build-releases.yml`) tự động biên dịch và đính kèm vào mục **Releases (`latest-build`)** cũng như **Actions Artifacts**:
- **`SoulDungeon-Windows.exe`**: Bản Windows x64 Portable (Electron), nhấn đúp chạy ngay không cần cài đặt.
- **`SoulDungeon-iOS.ipa`**: Bản iOS (Capacitor + Xcode Release `iphoneos`, unsigned) — cài lên iPhone/iPad bằng **Sideloadly**, **AltStore**, **SideStore**, hoặc **TrollStore**.

## Tính năng chính
- **6 nhân vật** (`src/data/characters.json`): Knight (Iron Aegis), Rogue (Phantom Roll), Wizard (Arcane Storm), Assassin (Shadow Cloak), Engineer (Auto Turret), Berserker (Blood Frenzy).
- **26 vũ khí thuộc 5 nhóm** (`src/data/weapons.json`): súng (pistol/shotgun/rifle/rocket), cận chiến (kiếm/rìu/dao — chém tan đạn địch), cung, phép (staff tự tìm mục tiêu/nảy tường), đặc biệt (railgun/chakram/cannon). Cầm tối đa 2 vũ khí, đổi bằng `E` hoặc click ô vũ khí.
- **9 loại quái** (`src/data/enemies.json`): đuổi bám, giữ khoảng cách bắn, lao thẳng (charge), triệu hồi quái con, nổ khi chết, bắn tỏa 8 hướng, bắn tỉa có tia ngắm laser, shotgun chùm — scale theo tầng.
- **3 Boss theo biome** (`src/data/bosses.json`): mỗi boss 2 phase, 3 pattern tấn công kèm vòng đỏ cảnh báo trước khi nổ AoE.
- **Lưới phòng 5x5 ngẫu nhiên & Minimap**: phòng xuất phát, phòng quái (tự khóa cửa, clear mở cửa + thưởng rương/máy bán nước/tượng buff 1-trong-3), phòng rương, phòng shop (3 kệ hàng mua bằng Coin), phòng boss & cổng chuyển tầng.
- **Tiến trình vĩnh viễn**: chết hoặc chiến thắng đều lưu Gem vào `localStorage` để nâng cấp vĩnh viễn (HP, Giáp, Energy, Tỉ lệ rương hiếm, Coin khởi đầu) trong `src/data/upgrades.json`.
- **Điều khiển PC & Mobile**: `WASD` + Chuột + `Space` (Skill) + `E` (Tương tác/Đổi súng) + `1/2` (Bình HP/ENG) + `Esc` (Tạm dừng); trên Mobile tự hiện Joystick ảo + nút `BẮN`/`SKILL`/`ĐỔI` bằng Pointer Events thuần.
- **Thay sprite / âm thanh không sửa code**: đặt PNG `16x16` vào `public/assets/sprites/` hoặc `.wav` vào `public/assets/audio/` và thêm tên key vào `src/data/assetsManifest.ts`.
