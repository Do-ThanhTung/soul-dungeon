import { CHARACTERS } from '../data/characters';
import { PETS } from '../data/pets';

function createPixelCanvas(
  grid: string[],
  palette: Record<string, string>,
  width = 16,
  height = 16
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

/** Shifts body pixels slightly down by 1px for a crisp 2-frame pixel idle breathing frame. */
function createIdleFrame2(base: HTMLCanvasElement): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = base.width;
  c.height = base.height;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  ctx.imageSmoothingEnabled = false;
  // Upper 11 rows shifted down by 1px, feet stay planted
  ctx.drawImage(base, 0, 0, base.width, 11, 0, 1, base.width, 11);
  ctx.drawImage(base, 0, 12, base.width, 4, 0, 12, base.width, 4);
  return c;
}

interface HeroTemplate {
  grid: string[];
  basePalette: Record<string, string>;
  altPalette: Record<string, string>;
}

const HERO_TEMPLATES: Record<string, HeroTemplate> = {
  knight: {
    grid: [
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
    basePalette: { o: '#15121d', r: '#e63946', s: '#adb5bd', w: '#e9ecef', k: '#1d1a26', b: '#457b9d', g: '#ffd166', d: '#343a40', h: '#6c757d' },
    altPalette: { o: '#15121d', r: '#ffd166', s: '#495057', w: '#ff4d6d', k: '#1d1a26', b: '#9b2226', g: '#ffbe0b', d: '#212529', h: '#d62828' }
  },
  rogue: {
    grid: [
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
    basePalette: { o: '#15121d', d: '#2b2d42', g: '#80ed99', s: '#ffcdb2', k: '#15121d', r: '#ef476f', y: '#ffd166' },
    altPalette: { o: '#15121d', d: '#1d3557', g: '#00f5d4', s: '#ffe5d9', k: '#15121d', r: '#00bbf9', y: '#ff006e' }
  },
  wizard: {
    grid: [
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
    basePalette: { o: '#15121d', p: '#3a0ca3', y: '#ffd166', s: '#ffe5d9', b: '#4cc9f0', k: '#15121d', c: '#4cc9f0', d: '#240046' },
    altPalette: { o: '#15121d', p: '#0077b6', y: '#caf0f8', s: '#ffe5d9', b: '#00f5d4', k: '#15121d', c: '#90e0ef', d: '#03045e' }
  },
  elf: {
    grid: [
      '....oooooooo....',
      '...oggggggggo...',
      '.ooogggyygggooo.',
      '..ogssssssssgo..',
      '...osgksskgso...',
      '...osssssssso...',
      '....oooooooo....',
      '...oggggggggo...',
      '..oogggbbgggoo..',
      '..ooggggggggoo..',
      '...ogddddddgo...',
      '....oob..boo....',
      '....oo....oo....',
      '................',
      '................',
      '................'
    ],
    basePalette: { o: '#15121d', g: '#40916c', y: '#ffd166', s: '#ffe5d9', k: '#15121d', b: '#bc6c25', d: '#2d6a4f' },
    altPalette: { o: '#15121d', g: '#f77f00', y: '#ffd166', s: '#ffe5d9', k: '#15121d', b: '#9b2226', d: '#7f4f24' }
  },
  alchemist: {
    grid: [
      '....oooooooo....',
      '...oggggggggo...',
      '..oggggggggggo..',
      '..ogggccccgggo..',
      '..oggcyggycggo..',
      '..ogggccccgggo..',
      '...oooooooooo...',
      '...odddggdddo...',
      '..ooddggggddoo..',
      '...oddddddddo...',
      '....ood..doo....',
      '....oo....oo....',
      '................',
      '................',
      '................',
      '................'
    ],
    basePalette: { o: '#15121d', g: '#8ac926', c: '#2b2d42', y: '#ffbe0b', d: '#386641' },
    altPalette: { o: '#15121d', g: '#c77dff', c: '#240046', y: '#00f5d4', d: '#3c096c' }
  },
  engineer: {
    grid: [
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
    basePalette: { o: '#15121d', y: '#f77f00', c: '#4cc9f0', w: '#ffffff', a: '#457b9d', d: '#1d3557' },
    altPalette: { o: '#15121d', y: '#3a86ff', c: '#00f5d4', w: '#ffffff', a: '#2b2d42', d: '#14213d' }
  },
  assassin: {
    grid: [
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
    basePalette: { o: '#15121d', k: '#22223b', r: '#d62828', w: '#ffffff' },
    altPalette: { o: '#15121d', k: '#edf2f4', r: '#4cc9f0', w: '#ff006e' }
  },
  priest: {
    grid: [
      '.....yyyyyy.....',
      '....oooooooo....',
      '...owwwwwwwwo...',
      '..owwwyyyywwwo..',
      '..owsssssssswo..',
      '..owsksssskswo..',
      '..owsssssssswo..',
      '....oooooooo....',
      '...owwyyyywwo...',
      '..oowwyyyywwoo..',
      '...owwwwwwwwo...',
      '....oow..woo....',
      '....oo....oo....',
      '................',
      '................',
      '................'
    ],
    basePalette: { o: '#15121d', y: '#ffd166', w: '#f8f9fa', s: '#ffe5d9', k: '#15121d' },
    altPalette: { o: '#15121d', y: '#90e0ef', w: '#2b2d42', s: '#ffe5d9', k: '#4cc9f0' }
  },
  vampire: {
    grid: [
      '...oooooooooo...',
      '..okkkkkkkkkko..',
      '..okkkrrrrkkko..',
      '...osssssssso...',
      '...osrksskrso...',
      '...ossswwssso...',
      '..oorrrrrrrroo..',
      '.orrkkkkkkkkrr0.',
      '..orrkrrrrkrro..',
      '...okkkkkkkko...',
      '....ook..koo....',
      '....oo....oo....',
      '................',
      '................',
      '................',
      '................'
    ],
    basePalette: { o: '#15121d', '0': '#15121d', k: '#1d1a26', r: '#9b2226', s: '#edf2f4', w: '#ff4d6d' },
    altPalette: { o: '#15121d', '0': '#15121d', k: '#3c096c', r: '#ffbe0b', s: '#fff3b0', w: '#ef476f' }
  },
  paladin: {
    grid: [
      '.....yyyyyy.....',
      '....oooooooo....',
      '...oyyyyyyyyo...',
      '...oywwwwwwyo...',
      '...oywkkkkwyo...',
      '...oyyyyyyyyo...',
      '....oooooooo....',
      '..oowwwwwwwwoo..',
      '.oowwwyyyywwwoo.',
      '..oowwwwwwwwoo..',
      '...oyywwwwyyo...',
      '....ooy..yoo....',
      '....oo....oo....',
      '................',
      '................',
      '................'
    ],
    basePalette: { o: '#15121d', y: '#ffd166', w: '#e9ecef', k: '#15121d' },
    altPalette: { o: '#15121d', y: '#4cc9f0', w: '#caf0f8', k: '#15121d' }
  },
  berserker: {
    grid: [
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
    basePalette: { o: '#15121d', r: '#e63946', s: '#ffcdb2', k: '#15121d', b: '#7f4f24', d: '#4a2c2a' },
    altPalette: { o: '#15121d', r: '#ffbe0b', s: '#ff6d00', k: '#15121d', b: '#343a40', d: '#212529' }
  },
  druid: {
    grid: [
      '..bb........bb..',
      '...booooooob....',
      '...oggggggggo...',
      '..ogssssssssgo..',
      '..ogskssssksgo..',
      '..ogssssssssgo..',
      '....oooooooo....',
      '...obbbggbbbo...',
      '..oobbbggbbboo..',
      '...obbbbbbbbo...',
      '....oob..boo....',
      '....oo....oo....',
      '................',
      '................',
      '................',
      '................'
    ],
    basePalette: { o: '#15121d', b: '#7f5539', g: '#52b788', s: '#ffcdb2', k: '#15121d' },
    altPalette: { o: '#15121d', b: '#b5838d', g: '#ff8fa3', s: '#ffe5d9', k: '#15121d' }
  },
  necromancer: {
    grid: [
      '....oooooooo....',
      '...oppppppppo...',
      '..opppccccpppo..',
      '..opkkkkkkkkpo..',
      '..opkckkkckkpo..',
      '..opkkkkkkkkpo..',
      '....oooooooo....',
      '...opppwwpppo...',
      '..oopppwwpppoo..',
      '...oppppppppo...',
      '....oop..poo....',
      '....oo....oo....',
      '................',
      '................',
      '................',
      '................'
    ],
    basePalette: { o: '#15121d', p: '#5a189a', c: '#c77dff', k: '#14111c', w: '#edf2f4' },
    altPalette: { o: '#15121d', p: '#1b4332', c: '#00f5d4', k: '#14111c', w: '#80ed99' }
  },
  taoist: {
    grid: [
      '......oooo......',
      '.....okkkko.....',
      '....oooooooo....',
      '...osssssssso...',
      '...osksssskso...',
      '...osssssssso...',
      '....oooooooo....',
      '...occcwwccco...',
      '..ooccwwwwccoo..',
      '...occcyyccco...',
      '...occcccccco...',
      '....ooc..coo....',
      '....oo....oo....',
      '................',
      '................',
      '................'
    ],
    basePalette: { o: '#15121d', k: '#2b2d42', s: '#ffe5d9', c: '#4cc9f0', w: '#edf2f4', y: '#ffd166' },
    altPalette: { o: '#15121d', k: '#5a189a', s: '#ffe5d9', c: '#ffd166', w: '#ffffff', y: '#ff006e' }
  },
  werewolf: {
    grid: [
      '..oo........oo..',
      '.obbboooooobbbo.',
      '..obbbbbbbbbbo..',
      '..obbrybbrybbo..',
      '..obbbwwwwbbbo..',
      '...obbbbbbbbo...',
      '....oooooooo....',
      '..oobbrrrrbboo..',
      '..oobbbbbbbboo..',
      '...obddddddbo...',
      '....oob..boo....',
      '....oo....oo....',
      '................',
      '................',
      '................',
      '................'
    ],
    basePalette: { o: '#15121d', b: '#8d99ae', r: '#ffd166', y: '#15121d', w: '#edf2f4', d: '#4a4e69' },
    altPalette: { o: '#15121d', b: '#6a040f', r: '#ffbe0b', y: '#15121d', w: '#ff4d6d', d: '#370617' }
  },
  swordmaster: {
    grid: [
      '....oooooooo....',
      '...okkkkkkkko...',
      '..okkkbbbbkkko..',
      '...osssssssso...',
      '...osksssskso...',
      '...osssssssso...',
      '...oooyyyyooo...',
      '..oobbbwwbbboo..',
      '..oobbbbbbbboo..',
      '...obddddddbo...',
      '....oob..boo....',
      '....oo....oo....',
      '................',
      '................',
      '................',
      '................'
    ],
    basePalette: { o: '#15121d', k: '#1d3557', b: '#457b9d', s: '#ffe5d9', y: '#ffbe0b', w: '#edf2f4', d: '#2b2d42' },
    altPalette: { o: '#15121d', k: '#2b2d42', b: '#d90429', s: '#ffe5d9', y: '#ff006e', w: '#ffd166', d: '#14111c' }
  }
};

const PET_GRIDS: Record<string, { grid: string[]; base: Record<string, string>; alt: Record<string, string> }> = {
  cat: {
    grid: [
      '................',
      '................',
      '...oo......oo...',
      '..oppooooooppo..',
      '..oppppppppppo..',
      '..oppkppppkppo..',
      '..opppprrppppo..',
      '...oppppppppo...',
      '...opppwwpppo..o',
      '...oppppppppo.op',
      '....oop..poooo..',
      '....oo....oo....',
      '................',
      '................',
      '................',
      '................'
    ],
    base: { o: '#15121d', p: '#f4a261', k: '#15121d', r: '#ff8fa3', w: '#fff3b0' },
    alt: { o: '#15121d', p: '#2b2d42', k: '#c77dff', r: '#ff4d6d', w: '#8d99ae' }
  },
  dog: {
    grid: [
      '................',
      '................',
      '..ooo......ooo..',
      '.opppoooooooppp.',
      '..oppppppppppo..',
      '..oppkpwwpkppo..',
      '..oppppkkppppo..',
      '...opppwwpppo...',
      '...oppppppppo.o.',
      '...oppppppppoo..',
      '....oop..poo....',
      '....oo....oo....',
      '................',
      '................',
      '................',
      '................'
    ],
    base: { o: '#15121d', p: '#e9c46a', k: '#15121d', w: '#f8f9fa' },
    alt: { o: '#15121d', p: '#4cc9f0', k: '#15121d', w: '#ffffff' }
  },
  rabbit: {
    grid: [
      '....oo....oo....',
      '...owwo..owwo...',
      '...owpo..owpo...',
      '...owwo..owwo...',
      '...oooooooooo...',
      '..owwwwwwwwwwo..',
      '..owwkwrrwkww0..',
      '..owwwwwwwwwwo..',
      '...owwwwwwwwo...',
      '....oow..woo....',
      '....oo....oo....',
      '................',
      '................',
      '................',
      '................',
      '................'
    ],
    base: { o: '#15121d', '0': '#15121d', w: '#f8f9fa', p: '#ff8fa3', k: '#15121d', r: '#ef476f' },
    alt: { o: '#15121d', '0': '#15121d', w: '#ffd166', p: '#ff9f1c', k: '#15121d', r: '#c77dff' }
  },
  baby_dragon: {
    grid: [
      '................',
      '...yy......yy...',
      '..oyoooooooooy..',
      '.oorrrrrrrrrroo.',
      'orrrrrkrrkrrrrro',
      '.oorrrrrrrrrroo.',
      '...orryyyyrr0...',
      '..oorryyyyrroo..',
      '...orrrrrrrro...',
      '....oor..roo....',
      '....oo....oo....',
      '................',
      '................',
      '................',
      '................',
      '................'
    ],
    base: { o: '#15121d', '0': '#15121d', r: '#ef476f', y: '#ffd166', k: '#15121d' },
    alt: { o: '#15121d', '0': '#15121d', r: '#4cc9f0', y: '#caf0f8', k: '#15121d' }
  },
  wolf_pup: {
    grid: [
      '................',
      '...oo......oo...',
      '..oggooooooggo..',
      '..oggggggggggo..',
      '..oggykggykg0o..',
      '..ogggwwwwgggo..',
      '...oggggggggo...',
      '...oggwwwwggo.o.',
      '...oggggggggoo..',
      '....oog..goo....',
      '....oo....oo....',
      '................',
      '................',
      '................',
      '................',
      '................'
    ],
    base: { o: '#15121d', '0': '#15121d', g: '#8d99ae', y: '#ffd166', k: '#15121d', w: '#edf2f4' },
    alt: { o: '#15121d', '0': '#15121d', g: '#ffd166', y: '#ff006e', k: '#15121d', w: '#fff3b0' }
  },
  phoenix: {
    grid: [
      '......yyyy......',
      '....ooyyyyoo....',
      '..oorrrrrrrroo..',
      '.orrrryyryyrrro.',
      'orryyykrrkyyyrro',
      '.orrrrrrrrrrrro.',
      '..oorryyyyrroo..',
      '...oorrrrrroo...',
      '....ooy..yoo....',
      '.....o....o.....',
      '................',
      '................',
      '................',
      '................',
      '................',
      '................'
    ],
    base: { o: '#15121d', r: '#ff6d00', y: '#ffd166', k: '#15121d' },
    alt: { o: '#15121d', r: '#00bbf9', y: '#00f5d4', k: '#15121d' }
  },
  robot_pet: {
    grid: [
      '.......yy.......',
      '.......oo.......',
      '...oooooooooo...',
      '..osssssssssso..',
      '..osssccccssso..',
      '..osscwccwcsso..',
      '..osssssssssso..',
      '...oooooooooo...',
      '...osssyyssso...',
      '....oos..soo....',
      '....oo....oo....',
      '................',
      '................',
      '................',
      '................',
      '................'
    ],
    base: { o: '#15121d', s: '#adb5bd', c: '#4cc9f0', w: '#ffffff', y: '#ffd166' },
    alt: { o: '#15121d', s: '#ffd166', c: '#ff006e', w: '#ffffff', y: '#4cc9f0' }
  },
  imp: {
    grid: [
      '..rr........rr..',
      '...roooooooor...',
      '..orrrrrrrrrro..',
      '..orrykrrkyrro..',
      '..orrrrrrrrrro..',
      '...orrrwwrrro...',
      '..oorrrrrrrroo..',
      '.orrkkkkkkkkrr0.',
      '...orrrrrrrro...',
      '....oor..roo....',
      '....oo....oo....',
      '................',
      '................',
      '................',
      '................',
      '................'
    ],
    base: { o: '#15121d', '0': '#15121d', r: '#d90429', y: '#ffd166', k: '#15121d', w: '#ffffff' },
    alt: { o: '#15121d', '0': '#15121d', r: '#7209b7', y: '#00f5d4', k: '#15121d', w: '#ffffff' }
  }
};

export function createStep4Sprites(): Record<string, HTMLCanvasElement> {
  const sprites: Record<string, HTMLCanvasElement> = {};

  // All 16 Heroes + 2 skins each + 2-frame idle animations!
  for (const ch of CHARACTERS) {
    const tpl = HERO_TEMPLATES[ch.id] ?? HERO_TEMPLATES.knight;
    const baseCanvas = createPixelCanvas(tpl.grid, tpl.basePalette);
    sprites[`char_${ch.id}`] = baseCanvas;
    sprites[`char_${ch.id}_f2`] = createIdleFrame2(baseCanvas);

    for (const skin of ch.skins) {
      if (skin.id === 'default') continue;
      const altCanvas = createPixelCanvas(tpl.grid, tpl.altPalette);
      sprites[skin.spriteKey] = altCanvas;
      sprites[`${skin.spriteKey}_f2`] = createIdleFrame2(altCanvas);
    }
  }

  // All 8 Pets + 2 skins each
  for (const pet of PETS) {
    const def = PET_GRIDS[pet.id] ?? PET_GRIDS.cat;
    const baseCanvas = createPixelCanvas(def.grid, def.base);
    sprites[`pet_${pet.id}`] = baseCanvas;
    sprites[`pet_${pet.id}_f2`] = createIdleFrame2(baseCanvas);

    for (const skin of pet.skins) {
      if (skin.id === 'default') continue;
      const altCanvas = createPixelCanvas(def.grid, def.alt);
      sprites[skin.spriteKey] = altCanvas;
      sprites[`${skin.spriteKey}_f2`] = createIdleFrame2(altCanvas);
    }
  }

  // 2 New Bosses (Frost Wyrm & Void Reaper) -> 5 Bosses total
  sprites.boss_frost_wyrm = createPixelCanvas(
    [
      '..cc........cc..',
      '.ocllooooooellc.',
      '..ocllllllllco..',
      '.ocllwkllkwllco.',
      'ocllllllllllllco',
      '.ocllwwwwwwllco.',
      '..ooccccccccoo..',
      '.occcbbbbbbccco.',
      'occcbbwwwwbbccco',
      '.occcbbbbbbccco.',
      '..ooccccccccoo..',
      '...ooc....coo...',
      '................',
      '................',
      '................',
      '................'
    ],
    { o: '#15121d', c: '#0077b6', l: '#4cc9f0', w: '#ffffff', k: '#15121d', b: '#90e0ef', e: '#00b4d8' }
  );

  sprites.boss_void_reaper = createPixelCanvas(
    [
      '....oooooooo....',
      '..ooppppppppoo..',
      '.oppkkkkkkkkppo.',
      '.opkkrrkkrrkkpo.',
      '.oppkkkkkkkkppo.',
      '..oopppwwpppoo..',
      '.oppppppppppppo.',
      'opppccppppccpppo',
      'oppppccccccppppo',
      '.oppppppppppppo.',
      '..opppkkkkpppo..',
      '...opp....ppo...',
      '....o......o....',
      '................',
      '................',
      '................'
    ],
    { o: '#15121d', p: '#3c096c', k: '#14111c', r: '#ff006e', w: '#c77dff', c: '#ff4d6d' }
  );

  // 2 Mechs
  sprites.mech_titan = createPixelCanvas(
    [
      '...oooooooooo...',
      '..osssssssssso..',
      '.osssccccccssso.',
      '.ossccwwwwccsso.',
      'oossssssssssssoo',
      'ossyyyyssyyyyss0',
      'osssssssssssssso',
      'osssddddddddssso',
      '.osssssssssssso.',
      '..oosss..sssoo..',
      '..ooddd..dddoo..',
      '..oooo....oooo..',
      '................',
      '................',
      '................',
      '................'
    ],
    { o: '#15121d', '0': '#15121d', s: '#adb5bd', c: '#ff9f1c', w: '#fff3b0', y: '#f77f00', d: '#495057' }
  );

  sprites.mech_plasma = createPixelCanvas(
    [
      '...oooooooooo...',
      '..obbbbbbbbbbo..',
      '.obbbccccccbbbo.',
      '.obbccwwwwccbbo.',
      'oobbbbbbbbbbbboo',
      'obbccccbbccccbb0',
      'obbbbbbbbbbbbbbo',
      'obbbddddddddbbbo',
      '.obbbbbbbbbbbbo.',
      '..oobbb..bbboo..',
      '..ooddd..dddoo..',
      '..oooo....oooo..',
      '................',
      '................',
      '................',
      '................'
    ],
    { o: '#15121d', '0': '#15121d', b: '#3a0ca3', c: '#00f5d4', w: '#ffffff', d: '#240046' }
  );

  // 2 Mounts
  sprites.mount_boar = createPixelCanvas(
    [
      '................',
      '................',
      '...oooooooooo...',
      '..obbbbbbbbbbo..',
      '.owbbbbbbkbbbbo.',
      '.owwbbbbbbbbbb0.',
      '..obbbbbbbbbbo..',
      '..obbbddddbbbo..',
      '...oob....boo...',
      '...oo......oo...',
      '................',
      '................',
      '................',
      '................',
      '................',
      '................'
    ],
    { o: '#15121d', '0': '#15121d', b: '#7f5539', d: '#5c3317', w: '#edf2f4', k: '#15121d' }
  );

  sprites.mount_horse = createPixelCanvas(
    [
      '..........ooo...',
      '.........owwwo..',
      '........owwkwwo.',
      '...oooooowwwwo..',
      '..owwwwwwwwwwo..',
      '.owwwwwwwwwww0..',
      '..owwwyyyywwwo..',
      '..owwwwwwwwwwo..',
      '...oow....woo...',
      '...oo......oo...',
      '................',
      '................',
      '................',
      '................',
      '................',
      '................'
    ],
    { o: '#15121d', '0': '#15121d', w: '#edf2f4', k: '#15121d', y: '#ffd166' }
  );

  // Skeleton ally for Necromancer
  sprites.prop_skeleton_ally = createPixelCanvas(
    [
      '....oooooooo....',
      '...owwwwwwwwo...',
      '..owwckwwkcwwo..',
      '...owwwwwwwwo...',
      '....oooooooo....',
      '...owwccccwwo...',
      '...owwwwwwwwo...',
      '....oow..woo....',
      '....oo....oo....',
      '................',
      '................',
      '................',
      '................',
      '................',
      '................',
      '................'
    ],
    { o: '#15121d', w: '#edf2f4', c: '#00f5d4', k: '#15121d' }
  );

  // Hub NPCs: Guide & Gardener
  sprites.npc_guide = createPixelCanvas(
    [
      '....oooooooo....',
      '...obbbbbbbbo...',
      '..obbbyyyybbbo..',
      '...osssssssso...',
      '...osksssskso...',
      '...osssssssso...',
      '....oooooooo....',
      '...obbbwwbbbo...',
      '..oobbbwwbbboo..',
      '...obbbbbbbbo...',
      '....oob..boo....',
      '....oo....oo....',
      '................',
      '................',
      '................',
      '................'
    ],
    { o: '#15121d', b: '#3a86ff', y: '#ffd166', s: '#ffe5d9', k: '#15121d', w: '#ffffff' }
  );

  sprites.npc_gardener = createPixelCanvas(
    [
      '..oooooooooooo..',
      '.oyyyyyyyyyyyyo.',
      '...oossssssoo...',
      '...osksssskso...',
      '...osssssssso...',
      '....oooooooo....',
      '...oggggggggo...',
      '..oogggbbgggoo..',
      '...oggggggggo...',
      '....oob..boo....',
      '....oo....oo....',
      '................',
      '................',
      '................',
      '................',
      '................'
    ],
    { o: '#15121d', y: '#e9c46a', s: '#ffcdb2', k: '#15121d', g: '#52b788', b: '#7f5539' }
  );

  // Blood Altar & Cracked Wall & Spikes
  sprites.prop_altar = createPixelCanvas(
    [
      '....oooooooo....',
      '...orrrrrrrro...',
      '..orrrwwwwrrro..',
      '...orrrrrrrro...',
      '....oossssoo....',
      '...osssssssso...',
      '..osssrrrrssso..',
      '..osssssssssso..',
      '.oossssssssssoo.',
      '.oddddddddddddo.',
      '..oooooooooooo..',
      '................',
      '................',
      '................',
      '................',
      '................'
    ],
    { o: '#15121d', r: '#d90429', w: '#ff8fa3', s: '#6c757d', d: '#343a40' }
  );

  return sprites;
}
