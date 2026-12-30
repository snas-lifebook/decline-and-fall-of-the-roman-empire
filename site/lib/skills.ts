import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { REPO_ROOT } from './ontology'
import { splitFrontmatter, unwikilink } from './doc'

/**
 * 스킬 여덟 벌 — **산문이 아니라 필드로 둔다.**
 *
 * 앞 판은 `content/use/skills.md` 마크다운이었고 반려됐다("가독성이 너무 안 좋다,
 * 사용자적 관점의 UXUI와 라이팅이 되어 있지 않다"). 화면에서 무너진 자리는 셋이었다 —
 * 표 한 칸에 영문 슬러그 다섯이 뭉쳐 **세 줄로 흘렀고**, 「무엇을 하나: …」처럼 라벨이
 * 본문과 같은 줄에 붙은 불릿 넷은 훑을 수가 없었고, **정작 사람이 붙여넣을 「말 거는 법」이
 * 인라인 코드라 복사 버튼이 없었다.**
 *
 * 그래서 스킬을 쪼개 여기 둔다. 화면은 `components/`가 카드로 그린다. 문장 길이 제한
 * (does 50자, output 60자, 둘 다 한 문장)은 장식이 아니라 **카드가 무너지지 않는 한계**다.
 * 사실과 트리거 문구는 전부 위 마크다운과 `.agent/skills/<이름>/SKILL.md`에서 옮긴 것이고,
 * 새로 지어낸 것은 없다. `lib/recipes.ts`의 형제다.
 */

export type SkillTier = 'paste' | 'local' | 'operator'

export type Skill = {
  /** 코드 이름. 화면에서는 작게만 보인다 */
  id: string
  /** 한국어 이름. **이게 제목이다.** 명사형 한 줄 */
  title: string
  tier: SkillTier
  /** 무엇을 하나. **한 문장, 50자 이내** */
  does: string
  /** 무엇을 주면 되나. **한 줄** */
  input: string
  /** 무엇이 나오나. **한 문장, 60자 이내** */
  output: string
  /** AI 창에 그대로 붙여넣을 말. SKILL.md의 트리거 문구 원문 */
  say: string
  /**
   * 이 절차서의 「하지 말 것」 중 **시키는 사람이 알아야 할 한 줄.**
   *
   * 원문 여덟 벌의 「하지 말 것」이 이 절차서들의 존재 이유인데 앞 판에서 카드로
   * 옮기며 통째로 잘려 나갔다. 전부는 못 싣는다 — `.get()`을 쓰라는 식의 구현
   * 얘기는 읽는 사람 것이 아니다. 벌마다 **사람이 시킬 때 달라지는 것 하나**만 옮긴다.
   */
  caution?: string
}

export const SKILLS: Skill[] = [
  {
    id: 'fact-check',
    title: '책 서술을 사료와 대조하기',
    tier: 'paste',
    does: '책 본문 서술이 사료와 맞는지 문장 단위로 대조합니다.',
    // 발췌는 안 된다 — 문맥이 잘리면 인과관계 오류를 놓친다
    input: '검증할 포인트의 본문 문단 전체',
    output: '항목마다 책 서술·사료·판정·심각도·근거 다섯 줄이 나오고 끝에 건수 요약이 붙습니다.',
    say: '이 포인트 사실 확인해줘',
    caution: '발췌하지 말고 문단을 통째로 주세요. 문맥이 잘리면 인과관계 오류를 놓칩니다.',
  },
  {
    id: 'point-context',
    title: '포인트 하나를 통째로 정리하기',
    tier: 'local',
    does: '포인트 하나에 필요한 재료를 한 덩어리로 모읍니다.',
    input: '포인트 번호 하나',
    output: '본문 전문·나오는 인물과 지명·관계 목록·그 시기 연표가 한 덩어리로 나옵니다.',
    say: '3번 포인트 자료 모아줘',
    caution: '본문 링크 개수로 등장 인물을 세지 마세요. 처음 나온 뒤로는 링크가 빠진 곳이 있습니다.',
  },
  {
    id: 'entity-lookup',
    title: '인물·장소·사건 한 건 모아 보기',
    tier: 'local',
    does: '이름 하나를 받아 그 대상에 관한 모든 것을 모읍니다.',
    input: '찾을 이름 하나',
    output: '종류·별칭·등장 포인트·속성·포인트별 서술·관계 전체·노트 위치가 나옵니다.',
    say: '카이사르 정보 줘',
    caution: '이름이 여럿 걸리면 하나로 합친 답을 받지 마세요. 갈라서 보여달라고 하시면 됩니다.',
  },
  {
    id: 'relation-query',
    title: '관계 조건으로 찾기',
    tier: 'local',
    does: '조건을 걸어 해당하는 관계를 전부 뽑습니다.',
    input: '관계 종류·상대·연도 구간·포인트 번호 중 조건 하나 이상',
    output: '누가 누구에게 어떤 관계로 몇 년에 걸쳤는지가 목록으로 나옵니다.',
    say: '카이사르가 누구랑 동맹이었어',
    caution: '0건이 나와도 「그런 관계 없음」이 아닙니다. 아직 안 옮긴 관계 종류가 있습니다.',
  },
  {
    id: 'timeline-slice',
    title: '연도 구간으로 잘라 보기',
    tier: 'local',
    does: '연도 구간에 걸리는 사건·인물·관계를 뽑습니다.',
    input: '연도 구간 하나. 기원전인지 서기인지 밝혀 주세요',
    output: '구간에 걸리는 관계 목록과 연표가 나오고 연도 없어 빠진 건수도 밝힙니다.',
    say: '기원전 264~241년 사건 정리해줘',
    caution: '기원전은 음수입니다. 부호가 떨어지면 500년 넘게 어긋난 구간이 나옵니다.',
  },
  {
    id: 'homonym-check',
    title: '같은 이름의 두 인물 구별하기',
    tier: 'local',
    does: '이름이 같은 두 인물이 같은 사람인지 판정합니다.',
    input: '의심되는 인물 이름 둘',
    output: '후보 쌍·대조 근거·판정·확신도가 나오고 갈리지 않으면 보류로 남깁니다.',
    say: '이거 동명이인이야?',
    caution: '설명이 비슷하다거나 별칭이 겹친다는 이유로는 판정하지 않습니다. 양쪽 다 틀립니다.',
  },
  {
    id: 'propose-change',
    title: '자료 수정 제안서 만들기',
    tier: 'operator',
    does: '원본을 건드리지 않고 인물·관계 수정 제안서를 만듭니다.',
    input: '무엇을 왜 바꾸고 싶은지와 근거. 본문 줄 번호나 사료까지',
    output: '무엇을·왜·근거·대상 확인·규칙 대조·확신도를 담은 제안 파일 한 장이 나옵니다.',
    say: '온톨로지에 추가해줘',
    caution: '제안서까지입니다. 원본 파일을 직접 고치게 시키지 마세요. 항목이 사라진 적이 있습니다.',
  },
  {
    id: 'regenerate',
    title: '자료 다시 만들기',
    tier: 'operator',
    does: '스크립트를 대신 실행하지 않고 돌릴 순서만 정리합니다.',
    input: '무엇이 바뀌었는지. 새 좌표인지 새 경로인지 사람이 고친 것인지',
    output: '백업·실행 순서·끝난 뒤 확인할 것이 담긴 체크리스트가 나옵니다.',
    say: '온톨로지 재생성해줘',
    caution: '레포에서 돌려도 갱신되는 건 볼트입니다. 레포 반영은 손으로 복사해야 합니다.',
  },
]

/** 화면에 뜨는 순서. 지금 바로 되는 것이 먼저다 */
export const SKILL_TIERS: { tier: SkillTier; title: string; who: string; note: string }[] = [
  {
    tier: 'paste',
    title: '지금 바로 되는 것',
    who: '웹 ChatGPT·Claude만 쓰시는 분',
    note: '본문 텍스트만으로 완결되어 어느 화면에서든 「이 페이지 복사」로 가져다 붙이시면 그대로 돌아갑니다.',
  },
  {
    tier: 'local',
    title: '자료를 받아두어야 되는 것',
    who: '「AI에 자료 연결하기」를 마치신 분',
    note: '인물·관계 파일을 AI가 직접 열어 읽어야 하는 절차라 파일 없이 문장만 붙여넣으면 AI가 지어냅니다.',
  },
  {
    tier: 'operator',
    title: '운영자 전용',
    who: '자료를 관리하는 사람',
    note: '자료를 고치거나 다시 만들어내는 일이라 원본을 잘못 건드리면 되돌릴 수단이 없습니다.',
  },
]

/**
 * 스킬 정의 원문 — **빌드 때 `.agent/skills/<id>/SKILL.md`에서 읽어 온다.**
 * `changelog.ts`가 git log를, `doc.ts`가 content/를 읽는 것과 같은 수법이다.
 * 위 `SKILLS`는 사람이 다듬은 카드(요약)고, 이건 절차서 원문이다.
 */
export type SkillSource = { id: string; description: string; body: string }

/**
 * 위 카드가 가리키는 여덟 벌만 읽는다. `site/.agents`·`site/.claude`의 개발용
 * 스킬은 사용자 스킬이 아니라 화면에 안 올린다.
 */
const SKILLS_DIR = join(REPO_ROOT, '.agent/skills')

/** 맨 위 `# <id>` 한 줄은 카드 제목과 겹친다. 뗀다. */
const stripH1 = (md: string) => md.replace(/^#\s+.*\n+/, '')

/**
 * 절차서 코드블록에 박힌 로컬 절대경로에서 OS 사용자 이름을 지운다.
 * `/Users/…` → `~/…`. 깃허브 원문엔 그대로 있지만 다듬은 화면엔 안 싣는다.
 */
const stripHome = (md: string) => md.replace(/\/Users\/[^/\s]+\//g, '~/')

let cachedSkillSources: SkillSource[] | undefined

export function skillSources(): SkillSource[] {
  if (cachedSkillSources) return cachedSkillSources
  try {
    cachedSkillSources = readdirSync(SKILLS_DIR, { withFileTypes: true })
      .filter((d) => d.isDirectory())
      .map((d) => d.name)
      .sort()
      .flatMap((id) => {
        try {
          const raw = readFileSync(join(SKILLS_DIR, id, 'SKILL.md'), 'utf8')
          const { meta, body } = splitFrontmatter(raw)
          return [{ id, description: meta.description ?? '', body: stripHome(unwikilink(stripH1(body))) }]
        } catch {
          return [] // 이 한 벌만 못 읽어도 나머지는 산다
        }
      })
  } catch {
    cachedSkillSources = [] // .agent/skills 없는 빌드 환경. 화면이 스스로 숨는다
  }
  return cachedSkillSources
}

/** id → 절차서 원문. 페이지가 카드마다 붙일 때 쓴다. */
export function skillBodyById(): Map<string, string> {
  return new Map(skillSources().map((s) => [s.id, s.body]))
}
