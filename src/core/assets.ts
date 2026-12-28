export const TILE_SIZE = 16;

type SpriteSource = HTMLCanvasElement | HTMLImageElement;

function createPixelCanvas(
  grid: string[],
  palette: Record<string, string>,
  width = TILE_SIZE,
  height = TILE_SIZE
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  ctx.imageSmoothingEnabled = false;
  for (let y = 0; y < grid.length && y < height; y++) {
    const row = grid[y];
    for (let x = 0; x < row.length && x < width; x++) {
      const ch = row[x];
      const color = palette[ch];
      if (!color) continue;
      ctx.fillStyle = color;
      ctx.fillRect(x, y, 1, 1);
    }
  }
  return canvas;
}

function createProceduralSprites(): Record<string, HTMLCanvasElement> {
  const sprites: Record<string, HTMLCanvasElement> = {};

  // === TILES ===
  sprites.tile_floor = createPixelCanvas(
    [
      'bbbbbbbbbbbbbbbb',
      'baaaaaaaaaaaaaac',
      'baaaaaaaaaaaaaac',
      'baaaaaabaaaaaaac',
      'baaaaaaaaaaaaaac',
      'baaaaaaaaaaaaaac',
      'baaaaaaaaaaaaaac',
      'bccccccbccccccbc',
      'bbbbbbbbbbbbbbbb',
      'baaaaaacbaaaaaac',
      'baaaaaacbaaaaaac',
      'baaaaaacbaaaabac',
      'baaaaaacbaaaaaac',
      'baaaaaacbaaaaaac',
      'baaaaaacbaaaaaac',
      'bcccccccbccccccb'
    ],
    { a: '#2b2738', b: '#231f2e', c: '#342f44' }
  );

  sprites.tile_floor_alt = createPixelCanvas(
    [
      'bbbbbbbbbbbbbbbb',
      'baaaaaaaaaaaaaac',
      'baaaadadaaaaaaac',
      'baaaaaadaaaaaaac',
      'baaaaaaaaaaaaaac',
      'baaaaaaaaaaaaaac',
      'baaaaaaaaaaaaaac',
      'bccccccbccccccbc',
      'bbbbbbbbbbbbbbbb',
      'baaaaaacbaaaaaac',
      'baaaaaacbaadaaac',
      'baaaaaacbaaaaaac',
      'baadaaacbaaaaaac',
      'baaaaaacbaaaaaac',
      'baaaaaacbaaaaaac',
      'bcccccccbccccccb'
    ],
    { a: '#2c283a', b: '#221e2d', c: '#363147', d: '#1d1a27' }
  );

  sprites.tile_wall = createPixelCanvas(
    [
      'dddddddddddddddd',
      'cccccccccccccccc',
      'cbbbbbbcbbbbbbbc',
      'cbbbbbbcbbbbbbbc',
      'cbbbbbbcbbbbbbbc',
      'caaaaaacaaaaaaac',
      'dddddddddddddddd',
      'cbbcbbbbbbbcbbbc',
      'cbbcbbbbbbbcbbbc',
      'cbbcbbbbbbbcbbbc',
      'caacaaaaaaacaaac',
      'dddddddddddddddd',
      'cbbbbbbcbbbbbbbc',
      'cbbbbbbcbbbbbbbc',
      'caaaaaacaaaaaaac',
      'eeeeeeeeeeeeeeee'
    ],
    { a: '#403a54', b: '#524b6b', c: '#696187', d: '#272334', e: '#191622' }
  );

  sprites.tile_wall_top = createPixelCanvas(
    [
      'aaaaaaaaaaaaaaaa',
      'abbbbbbbbbbbbbba',
      'abccccccccccccba',
      'abcbbbbbbbbbbcba',
      'abcbbbbbbbbbbcba',
      'abcbbbbbbbbbbcba',
      'abcbbbbbbbbbbcba',
      'abcbbbbbbbbbbcba',
      'abcbbbbbbbbbbcba',
      'abcbbbbbbbbbbcba',
      'abcbbbbbbbbbbcba',
      'abcbbbbbbbbbbcba',
      'abcbbbbbbbbbbcba',
      'abccccccccccccba',
      'abbbbbbbbbbbbbba',
      'aaaaaaaaaaaaaaaa'
    ],
    { a: '#1e1b29', b: '#3b354f', c: '#4c4566' }
  );

  sprites.tile_pillar = createPixelCanvas(
    [
      '................',
      '..aaaaaaaaaaaa..',
      '.abbbbbbbbbbbba.',
      '.abcccccccccbba.',
      '.abcdddddddcbba.',
      '.abcdddddddcbba.',
      '.abcccccccccbba.',
      '.abbbbbbbbbbbba.',
      '.aeeeeeeeeeeeea.',
      '.aefeeefeeefeea.',
      '.aefeeefeeefeea.',
      '.aefeeefeeefeea.',
      '.aefeeefeeefeea.',
      '.aeeeeeeeeeeeea.',
      '..aaaaaaaaaaaa..',
      '................'
    ],
    { a: '#1b1824', b: '#5c5478', c: '#756b96', d: '#8c82b0', e: '#453e5c', f: '#332e45' }
  );

  sprites.tile_door_open = createPixelCanvas(
    [
      'aaaaaaaaaaaaaaaa',
      'abbbbbbbbbbbbbba',
      'abccccccccccccba',
      'abccddddddddccba',
      'abccddddddddccba',
      'abccddddddddccba',
      'abccddddddddccba',
      'abccddddddddccba',
      'abccddddddddccba',
      'abccddddddddccba',
      'abccddddddddccba',
      'abccddddddddccba',
      'abccccccccccccba',
      'abbbbbbbbbbbbbba',
      'aaaaaaaaaaaaaaaa',
      'aaaaaaaaaaaaaaaa'
    ],
    { a: '#211d2c', b: '#4f4866', c: '#39334d', d: '#282336' }
  );

  sprites.tile_door_locked = createPixelCanvas(
    [
      'aaaaaaaaaaaaaaaa',
      'abbbbbbbbbbbbbba',
      'abccacccacccacba',
      'abccacccacccacba',
      'abccacccacccacba',
      'abddddddddddddba',
      'abccacccacccacba',
      'abccaeecaeecacba',
      'abccaeecaeecacba',
      'abccacccacccacba',
      'abddddddddddddba',
      'abccacccacccacba',
      'abccacccacccacba',
      'abbbbbbbbbbbbbba',
      'aaaaaaaaaaaaaaaa',
      'aaaaaaaaaaaaaaaa'
    ],
    { a: '#191622', b: '#7b748f', c: '#3b242c', d: '#9890ad', e: '#ef476f' }
  );

  // === HEROES ===
  sprites.char_knight = createPixelCanvas(
    [
      '......rrrr......',
      '.....rrrrrr.....',
      '....oooooooo....',
      '...osssssssso...',
      '...oswwwwwwso...',
      '...oswkkkkwso...',
      '...oswkwwkwso...',
      '...osssssssso...',
      '....oooooooo....',
      '...obbbbbbbbo...',
      '..oobbbggbbboo..',
      '..oobbbbbbbboo..',
      '...obbbbbbbbo...',
      '....ooddddoo....',
      '....ooh..hoo....',
      '................'
    ],
    { o: '#15121d', r: '#e63946', s: '#adb5bd', w: '#e9ecef', k: '#1d1a26', b: '#457b9d', g: '#ffd166', d: '#343a40', h: '#6c757d' }
  );

  sprites.char_rogue = createPixelCanvas(
    [
      '....oooooooo....',
      '...oddddddddo...',
      '..odddggggdddo..',
      '..odssssssssdo..',
      '..odskssssksdo..',
      '..odssssssssdo..',
      '...ooorrrrooo...',
      '..oorrrrrrrroo..',
      '...oddddddddo...',
      '..oodddyydddoo..',
      '...oddddddddo...',
      '....ood..doo....',
      '....oo....oo....',
      '................',
      '................',
      '................'
    ],
    { o: '#15121d', d: '#2b2d42', g: '#80ed99', s: '#ffcdb2', k: '#15121d', r: '#ef476f', y: '#ffd166' }
  );

  sprites.char_wizard = createPixelCanvas(
    [
      '......oooo......',
      '.....oppppo.....',
      '....oppppppo....',
      '..oopppyypppoo..',
      '.oppppppppppppo.',
      '...oossssssoo...',
      '...osbksskbso...',
      '...osssssssso...',
      '....oooooooo....',
      '...opppccpppo...',
      '..ooppccccppoo..',
      '...oppppppppo...',
      '....oodppdoo....',
      '....oo....oo....',
      '................',
      '................'
    ],
    { o: '#15121d', p: '#3a0ca3', y: '#ffd166', s: '#ffe5d9', b: '#4cc9f0', k: '#15121d', c: '#4cc9f0', d: '#240046' }
  );

  sprites.char_assassin = createPixelCanvas(
    [
      '....oooooooo....',
      '...okkkkkkkko...',
      '..okkkrrrrkkko..',
      '..okkkkkkkkkko..',
      '..okkrwkkwrkko..',
      '..okkkkkkkkkko..',
      '...ooorrrrooo...',
      '..oorrrrrrrroo..',
      '...okkkkkkkko...',
      '..ookkrrrrkkoo..',
      '...okkkkkkkko...',
      '....ook..koo....',
      '....oo....oo....',
      '................',
      '................',
      '................'
    ],
    { o: '#15121d', k: '#22223b', r: '#d62828', w: '#ffffff' }
  );

  sprites.char_engineer = createPixelCanvas(
    [
      '....oooooooo....',
      '...oyyyyyyyyo...',
      '..oyyccccccyyo..',
      '..oyccwwwwccyo..',
      '..oyyccccccyyo..',
      '...oyyyyyyyyo...',
      '....oooooooo....',
      '...oaaaaaaaaao..',
      '..ooaayyyyaaoo..',
      '..ooaaaaaaaaao..',
      '...oaddddddao...',
      '....ooa..aoo....',
      '....oo....oo....',
      '................',
      '................',
      '................'
    ],
    { o: '#15121d', y: '#f77f00', c: '#4cc9f0', w: '#ffffff', a: '#457b9d', d: '#1d3557' }
  );

  sprites.char_berserker = createPixelCanvas(
    [
      '..rr..oooo..rr..',
      '...rorrrrrror...',
      '...orrrrrrrro...',
      '...osssssssso...',
      '...osrksskrso...',
      '...osssssssso...',
      '....oossssoo....',
      '..oobbbbbbbboo..',
      '.oobbrrrrrrbboo.',
      '..oobbbbbbbboo..',
      '...obddddddbo...',
      '....oob..boo....',
      '....oo....oo....',
      '................',
      '................',
      '................'
    ],
    { o: '#15121d', r: '#e63946', s: '#ffcdb2', k: '#15121d', b: '#7f4f24', d: '#4a2c2a' }
  );

  sprites.prop_turret = createPixelCanvas(
    [
      '................',
      '................',
      '.....oooooo.....',
      '....osssssso....',
      '...osssccssso...',
      '...osscwwcsso...',
      '...osssssssso...',
      '....oooooooo....',
      '.....ooddoo.....',
      '....ooddddoo....',
      '...ood.oo.doo...',
      '..ooo..oo..ooo..',
      '................',
      '................',
      '................',
      '................'
    ],
    { o: '#15121d', s: '#adb5bd', c: '#ff9f1c', w: '#ffffff', d: '#495057' }
  );

  // === 9 ENEMIES ===
  sprites.enemy_goblin_chaser = createPixelCanvas(
    [
      '................',
      '..oo........oo..',
      '.oggooooooooggo.',
      '..oggggggggggo..',
      '...oggggggggo...',
      '...ogykggkygo...',
      '...oggggggggo...',
      '....ogrrrrgo....',
      '....oooooooo....',
      '...obbbbbbbbo...',
      '..oobbbrrbbboo..',
      '...obbbbbbbbo...',
      '....oggoogg.....',
      '....ooh..hoo....',
      '................',
      '................'
    ],
    { o: '#15121d', g: '#52b788', y: '#ffd166', k: '#1b1824', r: '#ef476f', b: '#7f4f24', h: '#40916c' }
  );

  sprites.enemy_goblin_shooter = createPixelCanvas(
    [
      '.....oooooo.....',
      '....oppppppo....',
      '..ooppppppppoo..',
      '.oggooooooooggo.',
      '..oggggggggggo..',
      '...ogrkggkrgo...',
      '...oggggggggo...',
      '....oooooooo....',
      '...oppppppppo...',
      '..oopppyypppoo..',
      '...oppppppppo...',
      '....ooodddoo....',
      '....ooh..hoo....',
      '................',
      '................',
      '................'
    ],
    { o: '#15121d', g: '#74c69d', p: '#7209b7', r: '#ff4d6d', k: '#1b1824', y: '#ffd166', d: '#3c096c', h: '#40916c' }
  );

  sprites.enemy_boar_charger = createPixelCanvas(
    [
      '................',
      '....oooooooo....',
      '...obbbbbbbbo...',
      '..obbbddddbbbo..',
      '.obbrkbddbkrrbo.',
      '.owwbbbbbbbbwwo.',
      '..owbboooobwwo..',
      '..obbbbbbbbbbo..',
      '..obbbddddbbbo..',
      '..obbbbbbbbbbo..',
      '...oobboobboo...',
      '...oo......oo...',
      '................',
      '................',
      '................',
      '................'
    ],
    { o: '#15121d', b: '#8d5524', d: '#5c3317', r: '#ff4d6d', k: '#15121d', w: '#f4f1de' }
  );

  sprites.enemy_goblin_shaman = createPixelCanvas(
    [
      '....y..yy..y....',
      '....oyyyyyyo....',
      '...ooppppppoo...',
      '..ogooooooooogo.',
      '...oggggggggo...',
      '...ogckggkcgo...',
      '...oggggggggo...',
      '....oooooooo....',
      '...opppccpppo...',
      '..ooppccccppoo..',
      '...oppppppppo...',
      '....oodppdoo....',
      '....oo....oo....',
      '................',
      '................',
      '................'
    ],
    { o: '#15121d', y: '#ffd166', p: '#5a189a', g: '#52b788', c: '#c77dff', k: '#15121d', d: '#240046' }
  );

  sprites.enemy_slime_mini = createPixelCanvas(
    [
      '................',
      '................',
      '................',
      '.....oooooo.....',
      '...ooggggggoo...',
      '..ogggllllgggo..',
      '..ogglgggggggo..',
      '.ogggkggggkgggo.',
      '.oggggggggggggo.',
      '.oggggggggggggo.',
      '..ogggddddgggo..',
      '...oooooooooo...',
      '................',
      '................',
      '................',
      '................'
    ],
    { o: '#15121d', g: '#52b788', l: '#b7e4c7', d: '#2d6a4f', k: '#15121d' }
  );

  sprites.enemy_bomb_goblin = createPixelCanvas(
    [
      '.......yy.......',
      '......oyyo......',
      '.....ooffoo.....',
      '....oooooooo....',
      '...orrrrrrrro...',
      '..orrrddddrrro..',
      '..orwyrrrrwyro..',
      '..orrrrrrrrrro..',
      '..orrrryyrrrro..',
      '...orrrrrrrro...',
      '....oooooooo....',
      '....oor..roo....',
      '....oo....oo....',
      '................',
      '................',
      '................'
    ],
    { o: '#15121d', y: '#ffd166', f: '#ff9f1c', r: '#d62828', d: '#780000', w: '#ffffff' }
  );

  sprites.enemy_crystal_turret = createPixelCanvas(
    [
      '.......oo.......',
      '......occo......',
      '.....ocllco.....',
      '....ocllllco....',
      '...ocllwwllco...',
      '...ocllwwllco...',
      '...occcccccco...',
      '....occcccco....',
      '...oossssssoo...',
      '..osssssssssso..',
      '..osssddddssso..',
      '..osssssssssso..',
      '...oooooooooo...',
      '................',
      '................',
      '................'
    ],
    { o: '#15121d', c: '#00b4d8', l: '#48cae4', w: '#caf0f8', s: '#4a4e69', d: '#22223b' }
  );

  sprites.enemy_skeleton_sniper = createPixelCanvas(
    [
      '....oooooooo....',
      '...owwwwwwwwo...',
      '..owwwwwwwwwwo..',
      '..owwrkoorkwwo..',
      '..owwwwwwwwwwo...',
      '...owwkkkkwwo...',
      '....oooooooo....',
      '...odddwwdddo...',
      '..ooddwwwwddoo..',
      '...odddwwdddo...',
      '....oow..woo....',
      '....oow..woo....',
      '....oo....oo....',
      '................',
      '................',
      '................'
    ],
    { o: '#15121d', w: '#edf2f4', r: '#ff006e', k: '#15121d', d: '#2b2d42' }
  );

  sprites.enemy_orc_shotgunner = createPixelCanvas(
    [
      '....oooooooo....',
      '...oggggggggo...',
      '..oggddddddggo..',
      '..ogrkggggkrgo..',
      '..oggggggggggo..',
      '..ogwggggggwgo..',
      '...oooooooooo...',
      '..oaaaaaaaaaao..',
      '.ooaaayyyyaaaoo.',
      '..oaaaaaaaaaao..',
      '..oaddddddddao..',
      '...ooaa..aaoo...',
      '...oo......oo...',
      '................',
      '................',
      '................'
    ],
    { o: '#15121d', g: '#588157', d: '#344e41', r: '#ff595e', k: '#15121d', w: '#f4f1de', a: '#7f5539', y: '#ffd166' }
  );

  sprites.enemy_void_bat = createPixelCanvas(
    [
      '................',
      '................',
      '.oo..........oo.',
      'oppo..oooo..oppo',
      'opppooppppoopppo',
      'oppppoppppoppppo',
      '.opppprpprppppo.',
      '..ooppppppppoo..',
      '....oppppppo....',
      '.....opwwpo.....',
      '......oooo......',
      '................',
      '................',
      '................',
      '................',
      '................'
    ],
    { o: '#15121d', p: '#5a189a', r: '#ff4d6d', w: '#f4f1de' }
  );

  // === WEAPONS (Archetypes + Rarity tints) ===
  const pistolGrid = [
    '................',
    '................',
    '................',
    '................',
    '................',
    '....oooooooooo..',
    '...osssssssgggo.',
    '...oswwwwwwssso.',
    '...ossssssssooo.',
    '....ooooodo.....',
    '.......oodo.....',
    '......oodo......',
    '......oooo......',
    '................',
    '................',
    '................'
  ];
  sprites.weapon_pistol = createPixelCanvas(pistolGrid, { o: '#15121d', s: '#8d99ae', w: '#edf2f4', g: '#ffd166', d: '#5c4033' });
  sprites.weapon_pistol_rare = createPixelCanvas(pistolGrid, { o: '#15121d', s: '#3a86ff', w: '#a2d2ff', g: '#ffd166', d: '#2b2d42' });

  const shotgunGrid = [
    '................',
    '................',
    '................',
    '................',
    '................',
    '..ooooooooooooo.',
    '.osssssssssssggo',
    '.oddddwwwwsssso.',
    '.oddddooooooooo.',
    '..oooo..ooodo...',
    '........oooo....',
    '................',
    '................',
    '................',
    '................',
    '................'
  ];
  sprites.weapon_shotgun = createPixelCanvas(shotgunGrid, { o: '#15121d', s: '#6c757d', w: '#ced4da', g: '#f4a261', d: '#7f4f24' });
  sprites.weapon_shotgun_epic = createPixelCanvas(shotgunGrid, { o: '#15121d', s: '#7209b7', w: '#c77dff', g: '#ffd166', d: '#3c096c' });

  const rifleGrid = [
    '................',
    '................',
    '................',
    '......oooo......',
    '.....osssso.....',
    '.oooooooooooooo.',
    'ossssssssssssggo',
    'odddwwwwsssssso.',
    'odddooooooooooo.',
    '.ooo..oodo.oodo.',
    '......oooo..ooo.',
    '................',
    '................',
    '................',
    '................',
    '................'
  ];
  sprites.weapon_rifle = createPixelCanvas(rifleGrid, { o: '#15121d', s: '#5c677d', w: '#adb5bd', g: '#ffd166', d: '#33415c' });
  sprites.weapon_rifle_rare = createPixelCanvas(rifleGrid, { o: '#15121d', s: '#0077b6', w: '#4cc9f0', g: '#90e0ef', d: '#023e8a' });
  sprites.weapon_rifle_epic = createPixelCanvas(rifleGrid, { o: '#15121d', s: '#9d4edd', w: '#ff9f1c', g: '#ffd166', d: '#3c096c' });

  const rocketGrid = [
    '................',
    '................',
    '................',
    '................',
    '.ooooooooooooo..',
    'ossssssssssssro.',
    'ossswwwwssssrrro',
    'ossssssssssssro.',
    '.ooooooooooooo..',
    '....oodo..oodo..',
    '....oooo..oooo..',
    '................',
    '................',
    '................',
    '................',
    '................'
  ];
  sprites.weapon_rocket = createPixelCanvas(rocketGrid, { o: '#15121d', s: '#495057', w: '#adb5bd', r: '#ef476f', d: '#343a40' });
  sprites.weapon_rocket_epic = createPixelCanvas(rocketGrid, { o: '#15121d', s: '#5a189a', w: '#ff006e', r: '#ffd166', d: '#240046' });

  sprites.weapon_dagger = createPixelCanvas(
    [
      '................',
      '................',
      '................',
      '................',
      '................',
      '........ooooo...',
      '....oooswwwwwo..',
      '...odddossssso..',
      '....ooosooooo...',
      '................',
      '................',
      '................',
      '................',
      '................',
      '................',
      '................'
    ],
    { o: '#15121d', s: '#adb5bd', w: '#f8f9fa', d: '#7f4f24' }
  );

  const swordGrid = [
    '................',
    '................',
    '................',
    '................',
    '.....oo.........',
    '.....ogooooooo..',
    '..oooggwwwwwwwo.',
    '..oddggsssssssoo',
    '..oooggwwwwwwwo.',
    '.....ogooooooo..',
    '.....oo.........',
    '................',
    '................',
    '................',
    '................',
    '................'
  ];
  sprites.weapon_sword = createPixelCanvas(swordGrid, { o: '#15121d', s: '#adb5bd', w: '#edf2f4', g: '#ffd166', d: '#5c4033' });
  sprites.weapon_sword_rare = createPixelCanvas(swordGrid, { o: '#15121d', s: '#00b4d8', w: '#90e0ef', g: '#ffd166', d: '#1d3557' });
  sprites.weapon_sword_epic = createPixelCanvas(swordGrid, { o: '#15121d', s: '#ff9f1c', w: '#fff3b0', g: '#c77dff', d: '#5a189a' });

  sprites.weapon_axe = createPixelCanvas(
    [
      '................',
      '................',
      '.........oooo...',
      '........orrrro..',
      '.......orrwwrro.',
      '.......orrrrrro.',
      '..ooooooddoooo..',
      '..oddddddddo....',
      '..ooooooddoooo..',
      '.......orrrrrro.',
      '.......orrwwrro.',
      '........orrrro..',
      '.........oooo...',
      '................',
      '................',
      '................'
    ],
    { o: '#15121d', r: '#ef476f', w: '#ffb3c1', d: '#7f4f24' }
  );

  const bowGrid = [
    '................',
    '......ooo.......',
    '.....obbo.......',
    '......obbo......',
    '.......obbo.....',
    '......s.obbo....',
    '......s..obbo...',
    '...ooossssobo...',
    '......s..obbo...',
    '......s.obbo....',
    '.......obbo.....',
    '......obbo......',
    '.....obbo.......',
    '......ooo.......',
    '................',
    '................'
  ];
  sprites.weapon_bow = createPixelCanvas(bowGrid, { o: '#15121d', b: '#bc6c25', s: '#f4f1de' });
  sprites.weapon_bow_rare = createPixelCanvas(bowGrid, { o: '#15121d', b: '#4cc9f0', s: '#caf0f8' });
  sprites.weapon_bow_epic = createPixelCanvas(bowGrid, { o: '#15121d', b: '#ffd166', s: '#c77dff' });

  const staffGrid = [
    '................',
    '................',
    '................',
    '................',
    '...........ooo..',
    '..........ogggo.',
    '..ooooooooogwgo.',
    '..odddddddogggo.',
    '..oooooooo.ooo..',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................'
  ];
  sprites.weapon_staff = createPixelCanvas(staffGrid, { o: '#15121d', d: '#7f4f24', g: '#72efdd', w: '#ffffff' });
  sprites.weapon_staff_rare = createPixelCanvas(staffGrid, { o: '#15121d', d: '#5a189a', g: '#ff7b00', w: '#fff3b0' });
  sprites.weapon_staff_epic = createPixelCanvas(staffGrid, { o: '#15121d', d: '#240046', g: '#00f5d4', w: '#ffffff' });

  const specialGrid = [
    '................',
    '................',
    '................',
    '................',
    '....oooooooooo..',
    '...osssgggggggo.',
    '..osswwccccccco.',
    '..osssgggggggoo.',
    '....oooooodo....',
    '.........ooo....',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................'
  ];
  sprites.weapon_special = createPixelCanvas(specialGrid, { o: '#15121d', s: '#3a86ff', g: '#00bbf9', w: '#ffffff', c: '#90e0ef', d: '#2b2d42' });
  sprites.weapon_special_epic = createPixelCanvas(specialGrid, { o: '#15121d', s: '#ff006e', g: '#ffbe0b', w: '#ffffff', c: '#8338ec', d: '#3a0ca3' });

  // === PROPS & PICKUPS ===
  sprites.prop_chest_closed = createPixelCanvas(
    [
      '................',
      '................',
      '..oooooooooooo..',
      '.obbbbbbbbbbbbo.',
      '.obggbbbbbbggbo.',
      '.obbbbbbbbbbbbo.',
      '.oooooooooooooo.',
      '.oddddooodddddo.',
      '.odddoggooddddo.',
      '.oddddooodddddo.',
      '.odddbbbbbbdddo.',
      '.oddddddddddddo.',
      '..oooooooooooo..',
      '................',
      '................',
      '................'
    ],
    { o: '#15121d', b: '#bc6c25', d: '#7f4f24', g: '#ffd166' }
  );

  sprites.prop_chest_open = createPixelCanvas(
    [
      '..oooooooooooo..',
      '.oddddddddddddo.',
      '.odggddddddggdo.',
      '.oooooooooooooo.',
      '.oaaaaaaaaaaaao.',
      '.oaaaaaaaaaaaao.',
      '.oooooooooooooo.',
      '.obbbboooobbbbo.',
      '.obbboggobbbbbo.',
      '.obbbbbbbbbbbbo.',
      '.oddddddddddddo.',
      '..oooooooooooo..',
      '................',
      '................',
      '................',
      '................'
    ],
    { o: '#15121d', b: '#bc6c25', d: '#7f4f24', g: '#ffd166', a: '#1b1824' }
  );

  sprites.prop_vending = createPixelCanvas(
    [
      '..oooooooooooo..',
      '.occccccccccco..',
      '.ocbbbbbbbbcco..',
      '.ocbwwbbwwbcco..',
      '.ocbrrbbggbcco..',
      '.ocbbbbbbbbcco..',
      '.occcccccccccoo.',
      '.ocdddyyydddcco.',
      '.ocdddyyydddcco.',
      '.occcccccddccco.',
      '.ocdddaaaadccco.',
      '.ocdddaaaadccco.',
      '.occccccccccco..',
      '..oo........oo..',
      '................',
      '................'
    ],
    { o: '#15121d', c: '#3a86ff', b: '#1d3557', w: '#caf0f8', r: '#ef476f', g: '#80ed99', d: '#2b2d42', y: '#ffd166', a: '#0d0c14' }
  );

  sprites.prop_statue = createPixelCanvas(
    [
      '......oooo......',
      '.....oggggo.....',
      '....ogllllgo....',
      '.....oggggo.....',
      '....oossssoo....',
      '...osssssssso...',
      '..oosssccsssoo..',
      '...osssssssso...',
      '....osssssso....',
      '...osssssssso...',
      '..osssddddssso..',
      '..osssssssssso..',
      '.oossssssssssoo.',
      '.oddddddddddddo.',
      '..oooooooooooo..',
      '................'
    ],
    { o: '#15121d', g: '#c77dff', l: '#ffffff', s: '#8d99ae', c: '#4cc9f0', d: '#4a4e69' }
  );

  sprites.prop_shopkeeper = createPixelCanvas(
    [
      '....oooooooo....',
      '...oyyyyyyyyo...',
      '..ooyyddddyyoo..',
      '...oooooooooo...',
      '...osssssssso...',
      '...osksssskso...',
      '...osssssssso...',
      '....oooooooo....',
      '...oppppppppo...',
      '..oopppyypppoo..',
      '...oppppppppo...',
      '....ooddddoo....',
      '....oo....oo....',
      '................',
      '................',
      '................'
    ],
    { o: '#15121d', y: '#ffd166', d: '#bc6c25', s: '#ffcdb2', k: '#15121d', p: '#2a9d8f' }
  );

  sprites.boss_goblin_king = createPixelCanvas(
    [
      '..y..yy..yy..y..',
      '..oyyyyyyyyyyo..',
      '..oyryyyyyyryo..',
      '..oooooooooooo..',
      '.oggggggggggggo.',
      'ogggddddddddgggo',
      'oggrkggggggkrggo',
      'oggggggggggggggo',
      '.ogggwggggwgggo.',
      '..oooooooooooo..',
      '.orrrrrrrrrrrro.',
      'oorryyyyyyyyrrro',
      'oorrrrrrrrrrrrro',
      '.orrrddddddrrro.',
      '..ooorr..rrooo..',
      '..ooo......ooo..'
    ],
    { o: '#15121d', y: '#ffd166', r: '#d62828', g: '#52b788', d: '#2d6a4f', k: '#15121d', w: '#ffffff' }
  );

  sprites.boss_obsidian_colossus = createPixelCanvas(
    [
      '...oooooooooo...',
      '..oddddddddddo..',
      '.oddfddddddffdo.',
      '.odffddddddffdo.',
      'oddddddddddddddo',
      'oddffyyddyyffddo',
      'oddddddddddddddo',
      'odddffffffffdddo',
      '.oddddddddddddo.',
      'oodddffffffdddoo',
      'oddddffyyffddddo',
      'odddddffffdddddo',
      '.oddddddddddddo.',
      '..ooddd..dddoo..',
      '..oodd....ddoo..',
      '................'
    ],
    { o: '#15121d', d: '#343a40', f: '#ff6d00', y: '#ffbe0b' }
  );

  sprites.boss_astral_archon = createPixelCanvas(
    [
      '......oooo......',
      '....ooccccoo....',
      '...occllllcco...',
      '..occlwwwwlcco..',
      '..occkwccwkcco..',
      '..occlwwwwlcco..',
      '...occcccccco...',
      '.ooppppppppppoo.',
      'oppccppppppccppo',
      'opppccwwwwccpppo',
      '.oppppccccppppo.',
      '..oppppppppppo..',
      '...ooppppppoo...',
      '....ooc..coo....',
      '.....o....o.....',
      '................'
    ],
    { o: '#15121d', c: '#00f5d4', l: '#c77dff', w: '#ffffff', k: '#15121d', p: '#5a189a' }
  );

  return sprites;
}

import { CUSTOM_SPRITES } from '../data/assetsManifest';
import { CHARACTERS } from '../data/characters';
import type { Weapon } from '../data/weapons';
import { AnimationBank, type AnimatedSheet } from './animation';
import {
  drawAtlasFrame,
  drawAtlasFrameCentered,
  drawAtlasWeaponInHand,
  loadAtlas,
  pickAtlasAnimFrame,
  requestAtlas,
  type LoadedAtlas
} from './atlas';
import { createStep4Sprites } from './spritesStep4';

export class AssetManager {
  private sprites = new Map<string, SpriteSource>();
  public readonly animBank = new AnimationBank('./assets');
  private flashCanvas: HTMLCanvasElement;
  private flashCtx: CanvasRenderingContext2D | null;

  constructor() {
    const procedural = createProceduralSprites();
    for (const [key, canvas] of Object.entries(procedural)) {
      this.sprites.set(key, canvas);
    }
    const step4 = createStep4Sprites();
    for (const [key, canvas] of Object.entries(step4)) {
      this.sprites.set(key, canvas);
    }
    this.flashCanvas = document.createElement('canvas');
    this.flashCanvas.width = 64;
    this.flashCanvas.height = 64;
    this.flashCtx = this.flashCanvas.getContext('2d');

    this.loadManifestOverrides();
    // Background preload of default skin_0 atlases for the first batch of characters
    for (let i = 0; i < Math.min(16, CHARACTERS.length); i++) {
      void loadAtlas(CHARACTERS[i].atlasUrl);
    }
  }

  private loadManifestOverrides(): void {
    for (const key of CUSTOM_SPRITES) {
      const img = new Image();
      img.onload = () => {
        if (img.naturalWidth > 0 && img.naturalHeight > 0) {
          this.sprites.set(key, img);
        }
      };
      img.src = `./assets/sprites/${key}.png`;
    }
  }

  public get(key: string): SpriteSource | undefined {
    return this.sprites.get(key);
  }

  public getAtlas(atlasUrl: string, eagerEffects = false, requiredFrame?: string): LoadedAtlas | undefined {
    if (!atlasUrl) return undefined;
    return requestAtlas(atlasUrl, { eagerEffects, requiredFrame });
  }

  public preloadAtlas(atlasUrl: string, eagerEffects = false): Promise<LoadedAtlas | null> {
    if (!atlasUrl) return Promise.resolve(null);
    return loadAtlas(atlasUrl, { eagerEffects });
  }

  /**
   * Draws an animated Soul Knight 8.9.0 entity (character skin, pet, or mount) onto a UI <canvas>,
   * automatically falling back to procedural sprite only if the atlas has not loaded yet.
   */
  public drawAtlasPortraitOnCanvas(
    cv: HTMLCanvasElement,
    atlasUrl: string,
    fallbackKey: string,
    timeSec: number,
    state: 'idle' | 'run' = 'idle'
  ): void {
    const c2d = cv.getContext('2d');
    if (!c2d) return;
    c2d.imageSmoothingEnabled = false;
    c2d.clearRect(0, 0, cv.width, cv.height);

    const atlas = atlasUrl ? this.getAtlas(atlasUrl) : undefined;
    if (atlas) {
      const fname = pickAtlasAnimFrame(atlas, state, timeSec);
      if (fname && atlas.frames[fname]) {
        const fr = atlas.frames[fname];
        const cellH = Math.max(fr.h, Math.min(atlas.cellHeight || 40, fr.h + 10));
        const scale = Math.min((cv.width * 0.84) / Math.max(16, fr.w), (cv.height * 0.84) / Math.max(16, cellH));
        if (drawAtlasFrame(c2d, atlas, fname, cv.width * 0.5, cv.height - 4, scale, false)) {
          return;
        }
      }
    }

    const suffix = Math.floor(timeSec * 2.4) % 2 === 1 ? '_f2' : '';
    const sp = this.get(`${fallbackKey}${suffix}`) ?? this.get(fallbackKey);
    if (sp) {
      c2d.drawImage(sp, 4, 4, cv.width - 8, cv.height - 8);
    }
  }

  /**
   * Draws a real Soul Knight 8.9.0 weapon sprite onto a UI <canvas> (Codex, Chest, HUD), with fallback.
   */
  public drawWeaponOnCanvas(cv: HTMLCanvasElement, weapon: Weapon): void {
    const c2d = cv.getContext('2d');
    if (!c2d) return;
    c2d.imageSmoothingEnabled = false;
    c2d.clearRect(0, 0, cv.width, cv.height);

    const atlas = weapon.atlasUrl
      ? this.getAtlas(weapon.atlasUrl, false, weapon.atlasFrame)
      : undefined;
    if (atlas && weapon.atlasFrame) {
      if (
        drawAtlasFrameCentered(
          c2d,
          atlas,
          weapon.atlasFrame,
          cv.width * 0.5,
          cv.height * 0.5,
          cv.width * 0.82,
          cv.height * 0.82
        )
      ) {
        return;
      }
    }

    const sp = this.get(weapon.spriteKey);
    if (sp) {
      c2d.drawImage(sp, 4, 4, cv.width - 8, cv.height - 8);
    }
  }

  /**
   * Draws a real weapon sprite in world space (floor pickup, shop table).
   */
  public drawWeaponInWorld(
    ctx: CanvasRenderingContext2D,
    weapon: Weapon,
    centerX: number,
    centerY: number,
    maxBox = 16
  ): void {
    const atlas = weapon.atlasUrl
      ? this.getAtlas(weapon.atlasUrl, false, weapon.atlasFrame)
      : undefined;
    if (atlas && weapon.atlasFrame) {
      if (drawAtlasFrameCentered(ctx, atlas, weapon.atlasFrame, centerX, centerY, maxBox, maxBox)) {
        return;
      }
    }
    const sp = this.get(weapon.spriteKey);
    if (sp) {
      ctx.drawImage(sp, Math.round(centerX - maxBox * 0.5), Math.round(centerY - maxBox * 0.5), maxBox, maxBox);
    }
  }

  /**
   * Draws an equipped weapon in the player's rotated hand coordinate space.
   */
  public drawHeldWeapon(ctx: CanvasRenderingContext2D, weapon: Weapon, offsetX: number): void {
    const atlas = weapon.atlasUrl
      ? this.getAtlas(weapon.atlasUrl, false, weapon.atlasFrame)
      : undefined;
    if (atlas && weapon.atlasFrame) {
      if (drawAtlasWeaponInHand(ctx, atlas, weapon.atlasFrame, offsetX, 21)) {
        return;
      }
    }
    const sp = this.get(weapon.spriteKey);
    if (sp) {
      ctx.drawImage(sp, offsetX - 4, -8, 16, 16);
    } else {
      ctx.fillStyle = '#ffd166';
      ctx.fillRect(offsetX, -2, 8, 4);
    }
  }

  /** Renders a crisp white silhouette hit-flash matching the exact AnimatedSheet frame (zero per-frame allocations). */
  public drawSheetWhiteFlash(
    ctx: CanvasRenderingContext2D,
    sheet: AnimatedSheet,
    x: number,
    y: number,
    facingLeft: boolean,
    scale: number,
    alpha = 0.85
  ): void {
    const fctx = this.flashCtx;
    if (!fctx) return;
    const fw = sheet.atlas.frameWidth;
    const fh = sheet.atlas.frameHeight;
    if (this.flashCanvas.width < fw || this.flashCanvas.height < fh) {
      this.flashCanvas.width = Math.max(64, fw);
      this.flashCanvas.height = Math.max(64, fh);
    }
    fctx.setTransform(1, 0, 0, 1, 0, 0);
    fctx.clearRect(0, 0, this.flashCanvas.width, this.flashCanvas.height);
    fctx.globalCompositeOperation = 'source-over';
    fctx.imageSmoothingEnabled = false;
    const ax = sheet.atlas.anchor?.x ?? fw / 2;
    const ay = sheet.atlas.anchor?.y ?? fh - 1;
    sheet.draw(fctx, ax, ay, false, 1);
    fctx.globalCompositeOperation = 'source-atop';
    fctx.fillStyle = '#ffffff';
    fctx.fillRect(0, 0, fw, fh);
    fctx.globalCompositeOperation = 'source-over';

    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = alpha;
    ctx.translate(Math.round(x), Math.round(y));
    if (facingLeft) ctx.scale(-1, 1);
    ctx.drawImage(
      this.flashCanvas,
      0,
      0,
      fw,
      fh,
      -ax * scale,
      -ay * scale,
      fw * scale,
      fh * scale
    );
    ctx.restore();
  }
}
