export type SkillBehavior =
  | 'dual'
  | 'dash'
  | 'orb'
  | 'stealth'
  | 'turret'
  | 'throw'
  | 'summon'
  | 'shield'
  | 'heal'
  | 'root'
  | 'rage'
  | 'shout'
  | 'quake'
  | 'storm';

export interface Skill {
  id: string;
  name: string;
  cooldown: number;
  duration: number;
  energyCost: number;
  description: string;
  behavior: SkillBehavior;
  color: string;
  params?: {
    bonusArmor?: number;
    dashSpeed?: number;
    fireRateMult?: number;
    damageMult?: number;
    critMult?: number;
    timeScale?: number;
    orbCount?: number;
    turretCount?: number;
    summonCount?: number;
    healAmount?: number;
    hpCost?: number;
    rootDuration?: number;
    flaskCount?: number;
    waveCount?: number;
  };
}

export const SKILLS: Skill[] = [
  {
    id: 'dual_wield',
    name: 'Song Súng',
    cooldown: 20,
    duration: 8,
    energyCost: 18,
    description: 'Trong 8s bắn 2 đường đạn song song gấp đôi hỏa lực.',
    behavior: 'dual',
    color: '#ffd166'
  },
  {
    id: 'dodge_roll',
    name: 'Lộn Né',
    cooldown: 10,
    duration: 0.5,
    energyCost: 12,
    description: 'Lướt nhanh xuyên qua đạn, bất tử 0.5s và tăng chí mạng.',
    behavior: 'dash',
    color: '#80ed99',
    params: { dashSpeed: 310, critMult: 1.5 }
  },
  {
    id: 'arcane_orbs',
    name: 'Tam Cầu Phép',
    cooldown: 18,
    duration: 10,
    energyCost: 22,
    description: 'Triệu hồi 3 cầu phép bay quanh người tự động bắn quái gần.',
    behavior: 'orb',
    color: '#c77dff',
    params: { orbCount: 3 }
  },
  {
    id: 'elf_focus',
    name: 'Tập Trung',
    cooldown: 22,
    duration: 4,
    energyCost: 18,
    description: 'Làm chậm thời gian 4s để ngắm chuẩn và tăng chí mạng x2.',
    behavior: 'shout',
    color: '#90e0ef',
    params: { timeScale: 0.48, critMult: 2 }
  },
  {
    id: 'gas_grenade',
    name: 'Bình Độc Nổ',
    cooldown: 16,
    duration: 4,
    energyCost: 20,
    description: 'Ném 3 bình độc nổ tạo vùng sát thương theo thời gian.',
    behavior: 'throw',
    color: '#8ac926',
    params: { flaskCount: 3 }
  },
  {
    id: 'twin_turret',
    name: 'Đặt 2 Tháp Súng',
    cooldown: 25,
    duration: 20,
    energyCost: 24,
    description: 'Đặt 2 tháp súng tự động nhắm bắn quái trong 20s.',
    behavior: 'turret',
    color: '#ff9f1c',
    params: { turretCount: 2 }
  },
  {
    id: 'dark_blade',
    name: 'Ẩn Thân Đoạt Mệnh',
    cooldown: 14,
    duration: 3.5,
    energyCost: 18,
    description: 'Ẩn thân + tăng tốc lao tới, đòn đánh đầu tiên chí mạng x2.',
    behavior: 'stealth',
    color: '#a2d2ff',
    params: { damageMult: 2, dashSpeed: 240 }
  },
  {
    id: 'pray_heal',
    name: 'Thánh Quang Hồi Phục',
    cooldown: 20,
    duration: 1.5,
    energyCost: 24,
    description: 'Hồi ngay 3 máu và xóa sạch toàn bộ đạn độc quanh người.',
    behavior: 'heal',
    color: '#80ed99',
    params: { healAmount: 3 }
  },
  {
    id: 'bat_swarm',
    name: 'Đàn Dơi Hút Máu',
    cooldown: 18,
    duration: 3,
    energyCost: 20,
    description: 'Phóng đàn dơi truy đuổi quái, hồi máu theo sát thương gây ra.',
    behavior: 'storm',
    color: '#e63946',
    params: { waveCount: 8 }
  },
  {
    id: 'holy_shield',
    name: 'Khiên Thánh',
    cooldown: 30,
    duration: 2,
    energyCost: 20,
    description: 'Bật vòng khiên thánh chặn toàn bộ đạn và hồi năng lượng trong 2s.',
    behavior: 'shield',
    color: '#ffd166',
    params: { bonusArmor: 6 }
  },
  {
    id: 'blood_rage',
    name: 'Cuồng Nộ Huyết Chiến',
    cooldown: 25,
    duration: 3,
    energyCost: 16,
    description: 'Hy sinh 1 máu để nhận sát thương x2 và bất tử hoàn toàn trong 3s.',
    behavior: 'rage',
    color: '#ef476f',
    params: { hpCost: 1, damageMult: 2, fireRateMult: 1.45 }
  },
  {
    id: 'vine_snare',
    name: 'Dây Leo Trói Buộc',
    cooldown: 18,
    duration: 3,
    energyCost: 20,
    description: 'Triệu hồi dây leo trói chặt toàn bộ quái trong vùng 3s và gây sát thương.',
    behavior: 'root',
    color: '#52b788',
    params: { rootDuration: 3 }
  },
  {
    id: 'skeleton_army',
    name: 'Triệu Hồi Lính Xương',
    cooldown: 26,
    duration: 15,
    energyCost: 25,
    description: 'Triệu hồi 2 lính xương tự di chuyển và bắn quái trong 15s.',
    behavior: 'summon',
    color: '#b8f2e6',
    params: { summonCount: 2 }
  },
  {
    id: 'sword_fly',
    name: 'Kiếm Khí Hộ Thể',
    cooldown: 20,
    duration: 8,
    energyCost: 22,
    description: 'Kiếm khí xoay quanh người tự động phản đạn và chém quái áp sát.',
    behavior: 'orb',
    color: '#4cc9f0',
    params: { orbCount: 4 }
  },
  {
    id: 'wolf_transform',
    name: 'Hóa Sói Cuồng Dã',
    cooldown: 24,
    duration: 8,
    energyCost: 20,
    description: 'Biến hình Người Sói 8s: cào cận chiến siêu nhanh, tăng tốc và giảm sát thương.',
    behavior: 'rage',
    color: '#f77f00',
    params: { damageMult: 1.5, fireRateMult: 1.9 }
  },
  {
    id: 'v_slash_wave',
    name: 'Tam Hướng Kiếm Khí',
    cooldown: 15,
    duration: 0.5,
    energyCost: 18,
    description: 'Vung 3 luồng sóng kiếm hình chữ V xuyên đạn và quét sạch kẻ địch.',
    behavior: 'quake',
    color: '#ffbe0b',
    params: { waveCount: 3 }
  }
];

export function getSkillById(id: string): Skill {
  const found = SKILLS.find((s) => s.id === id);
  if (!found) {
    return SKILLS[0];
  }
  return found;
}
