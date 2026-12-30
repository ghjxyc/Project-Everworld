/**
 * Phase 14-C: boss / elite encounter feedback copy.
 * Pure data so deterministic tests can verify every mainline encounter has
 * readable intro, phase-two and defeat messaging without launching a browser.
 */
export type MainlineEncounterId =
  | 'elite-grove'
  | 'elite-reed'
  | 'elite-frost'
  | 'boss-mire'
  | 'boss-frost'
  | 'boss-gate';

export type EncounterEvent = 'intro' | 'phase2' | 'defeat';

export interface EncounterBanner {
  kicker: string;
  title: string;
  hint: string;
  tone: 'elite' | 'boss' | 'phase';
}

interface EncounterCopy {
  name: string;
  role: 'elite' | 'boss';
  introHint: string;
  phaseTitle: string;
  phaseHint: string;
  defeatHint: string;
}

const COPY: Record<MainlineEncounterId, EncounterCopy> = {
  'elite-grove': {
    name: '林径狩影',
    role: 'elite',
    introHint: '看准它的蓄力突进，侧开后再还击。',
    phaseTitle: '林径狩影',
    phaseHint: '它的动作变快了，留意突进方向。',
    defeatHint: '旧校准纹散去，林径的风重新流动。',
  },
  'elite-reed': {
    name: '芦影哨卫',
    role: 'elite',
    introHint: '横扫之前地面会亮起预警圈，先退出去。',
    phaseTitle: '芦影哨卫',
    phaseHint: '横扫范围扩大，别在圈里硬拼。',
    defeatHint: '截断的星络重新接上，栈道的雾淡了一层。',
  },
  'elite-frost': {
    name: '听风残卫',
    role: 'elite',
    introHint: '三连霜晶呈扇形射来，往侧翼绕开。',
    phaseTitle: '听风残卫',
    phaseHint: '齐射间隔缩短，保持移动别站桩。',
    defeatHint: '风蚀刻度重新对齐，星晷的回响清晰起来。',
  },
  'boss-mire': {
    name: '蚀潮沼主',
    role: 'boss',
    introHint: '一阶段留意震地预警圈；半血后会震地扩大并接三连爪。',
    phaseTitle: '蚀潮沼主 · 潮怒',
    phaseHint: '震地范围扩大，并会接连爪与潮涌——先退开预警圈，等它收招再贴近。',
    defeatHint: '潮门停止震荡，湿地的星络节点重新回应。',
  },
  'boss-frost': {
    name: '霜镜司辰',
    role: 'boss',
    introHint: '一阶段以霜晶点射为主；半血开裂后近身会绽开霜环。',
    phaseTitle: '霜镜司辰 · 镜裂',
    phaseHint: '齐射变为扇形，近身会绽开霜环——绕到侧翼，别贴脸。',
    defeatHint: '镜面残像碎裂，星晷完成回响。',
  },
  'boss-gate': {
    name: '守夜残影·无相',
    role: 'boss',
    introHint: '一阶段留意雷矢与近身横扫；半血会释放十字星爆与星环。',
    phaseTitle: '守夜残影·无相 · 无相',
    phaseHint: '星环贴着脚下亮起，十字星爆从四面扩散——远离环心，从十字空隙穿出去。',
    defeatHint: '残影散入晨雾，星门环心亮起，只等你走近。',
  },
};

export function getMainlineEncounterBanner(enemyId: string, event: EncounterEvent): EncounterBanner | null {
  const entry = (COPY as Record<string, EncounterCopy | undefined>)[enemyId];
  if (!entry) return null;
  if (event === 'intro') {
    return entry.role === 'boss'
      ? { kicker: 'BOSS · 守夜试炼', title: entry.name, hint: entry.introHint, tone: 'boss' }
      : { kicker: '精英遭遇', title: entry.name, hint: entry.introHint, tone: 'elite' };
  }
  if (event === 'phase2') {
    return { kicker: '第二阶段 · PHASE II', title: entry.phaseTitle, hint: entry.phaseHint, tone: 'phase' };
  }
  return entry.role === 'boss'
    ? { kicker: 'BOSS 已击败', title: entry.name, hint: entry.defeatHint, tone: 'boss' }
    : { kicker: '精英已击败', title: entry.name, hint: entry.defeatHint, tone: 'elite' };
}
