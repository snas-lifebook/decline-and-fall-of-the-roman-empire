import { Promo } from './Promo'
import { AppShell, TopNav, TopNavHeading, SideNav, SideNavItem, Stack } from '@astryxdesign/core'
import { navTree, type NavNode } from '../lib/nav'
import { SiteFooter } from './SiteFooter'
import { Search } from './Search'
import { ThemeToggle } from './ThemeToggle'
import { RailToggle } from './RailToggle'
import { ReadSize } from './ReadSize'
import { FocusExit } from './FocusExit'
import { Tour } from './Tour'
import { UPDATES } from '../lib/updates'

/**
 * 사이트 껍데기 — 상단 바 + 좌측 사이드바 + 본문 + 하단.
 *
 * `AppShell`·`TopNav`·`SideNav`는 필수 함수 prop이 없어 **서버 컴포넌트에서 그냥
 * 돈다**(실측). 클라이언트로 넘어가는 것은 「한 줄 남기기」와 「페이지 복사」뿐이다.
 *
 * `as={Link}`로 Next 라우터를 물리지 않고 평범한 `<a>`를 쓴다. 전부 정적 HTML이라
 * 전체 새로고침이 느리지 않고, 하이드레이션 비용이 0이 된다.
 *
 * 허브 `/`는 이 껍데기를 안 쓴다. 갈림길이지 문서가 아니다.
 */

/**
 * 이 묶음 **안에** 지금 화면이 있는가. 자기 자신은 안 친다.
 *
 * 앞 판은 주소 앞부분만 봤다(`path.startsWith(n.href + '/')`). 책이 생기면서 그게
 * 두 군데서 깨졌다 — 책의 주소는 `/read/rome30`인데 그 안의 글은 `/read/point/5`·
 * `/read/text/책머리에`라 **주소로는 책 밑이 아니다.** 값은 두 번 치러졌다.
 *
 *   - **대목을 읽는 동안 사이드바에서 차례가 통째로 사라졌다.** 5장을 읽다 20장으로
 *     건너뛸 길이 없어졌다는 뜻이다(내가 만든 회귀다)
 *   - **책 화면에서는 반대로 33편이 다 펼쳐졌다.** 본문이 이미 차례인 화면에서 같은
 *     33줄이 왼쪽에 또 서서 **사이드바에 스크롤이 하나 더 생겼다**(River 지적)
 *
 * 그래서 「자기 자신」과 「자기 안」을 가른다. 차례가 본문인 화면에서는 접히고,
 * 그 차례로 이동한 뒤에는 펴진다.
 */
function holds(n: NavNode, path: string): boolean {
  return (n.children ?? []).some(
    (c) => c.href === path || path.startsWith(`${c.href}/`) || holds(c, path),
  )
}

/**
 * 저절로 펴지는 묶음의 한도.
 *
 * **한눈에 들어오는 만큼만 저절로 편다.** 33편짜리 차례가 펴지면 사이드바가 화면보다
 * 길어져 **스크롤이 하나 더 생긴다** — 본문 스크롤 옆에 나란히(River 지적). 찾아보기
 * 8·시작하기 6·활용하기 4는 그 아래라 그대로 펴진다.
 *
 * 차례를 잃는 것은 아니다. 「30포인트 편역본」을 한 번 누르면 33편이 다 나온다 —
 * **스크롤 두 줄을 늘 지고 다니는 대신 필요할 때 한 번 누른다.**
 */
const AUTO_OPEN_MAX = 12

function itemsOf(nodes: NavNode[], path: string) {
  return nodes.map((n) => {
    /*
      「이 묶음이 지금 화면을 담고 있나」 + 「한눈에 들어오는 크기인가」.

      앞의 것만으로는 안 된다 — 33편짜리 차례는 담고 있어도 펴면 안 된다. 뒤의 것만
      으로도 안 된다 — 지금 안 보고 있는 묶음까지 다 펴진다.
    */
    const inside =
      (path === n.href || holds(n, path)) && (n.children?.length ?? 0) <= AUTO_OPEN_MAX
    return (
      <SideNavItem
        key={n.href}
        label={n.ready ? n.title : `${n.title} (준비 중)`}
        href={n.ready ? n.href : undefined}
        isSelected={path === n.href}
        isDisabled={!n.ready}
        // 33편이 늘 펼쳐져 있으면 사이드바가 본문보다 길어져 스크롤이 하나 더 생긴다.
        // 그 안에 들어와 있을 때만 연다 — 「안」의 뜻은 `holds`가 정한다
        collapsible={n.children ? { defaultIsCollapsed: !inside } : undefined}
      >
        {n.children ? itemsOf(n.children, path) : undefined}
      </SideNavItem>
    )
  })
}

export function Shell({
  path,
  where,
  aside,
  sidebar = true,
  maxWidth = 760,
  asideWidth = 220,
  children,
}: {
  /** 지금 화면의 주소. 사이드바 선택 표시에 쓴다 */
  path: string
  /** 피드백 초안에 실릴 자리 이름 */
  where: string
  /** 우측 목차. 없으면 2단이 된다 */
  aside?: React.ReactNode
  /** 허브는 끈다 — 갈림길에 갈림길 목록을 또 붙이지 않는다. 상단 바는 그대로 둔다 */
  sidebar?: boolean
  /** 본문 폭. 글은 760, 카드가 깔리는 허브는 960 */
  maxWidth?: number
  /** 날개 폭. 그림이 들어가면 넓힌다 */
  asideWidth?: number
  children: React.ReactNode
}) {
  return (
    <AppShell
      height="fill"
      topNav={
        <TopNav
          heading={
            <TopNavHeading
              // eslint-disable-next-line @next/next/no-img-element -- 24px 마크 한 장
              logo={<img src="/icons/mark.svg" alt="" width={24} height={24} />}
              heading="로마쇠망사 자료실"
              headingHref="/"
            />
          }
          startContent={
            /*
              왼쪽 목록 접기. **상단 바 왼쪽에 둔다** — 접는 대상 바로 위라 무엇을
              여닫는 손잡이인지 자리로 말한다. 오른쪽(찾기·밝기)은 화면 전체에
              대한 행동이고 이건 왼쪽 칸에 대한 것이라 자리를 가른다.
            */
            sidebar ? <RailToggle /> : undefined
          }
          endContent={
            <Stack direction="horizontal" gap={2} vAlign="center">
              {/* 객체가 644장이다. 사이드바 목록만으로는 「하스드루발 어디 나오더라」에 답이 안 된다 */}
              {/*
                「이 자료실은」을 상단에서 뺐다 — 이제 푸터가 전 화면에 그것과
                「바뀐 것」·자료 기준일까지 같이 놓는다. 위아래에 같은 링크가
                두 번 있으면 상단 바만 붐빈다. 위에는 **행동**(찾기·밝기)만 둔다.
              */}
              {/*
                글자 크기. **읽는 도중에 만지는 것**이라 상단 바에 낸다 — 톱니를
                찾아 패널을 열고 슬라이더를 끄는 세 동작이 한 동작이 된다.
                `-` `=` 키로도 된다(River 요청).
              */}
              <ReadSize />
              {/* 검색 박스는 밝기·글자크기와 같은 줄에 선다 — 화면 전체에 대한 행동이라
                  (River: 「검색은 맨 위 라인에 있어야」). 「찾기」 단추가 아니라 박스다(#9) */}
              <Search variant="box" />
              <ThemeToggle />
            </Stack>
          }
        />
      }
      sideNav={sidebar ? <SideNav>{itemsOf(navTree(), path)}</SideNav> : undefined}
    >
      {/*
        **푸터는 본문 칸 밖이다.** 안에 두면 좁은 화면에서 `wrap`이 날개를 본문
        칸 통째 아래로 내리는데, 그 칸의 맨 끝이 푸터다 — 즉 **폰에서 관계망과
        관계 목록이 푸터 아래로 밀려났다**(2026-08-17 실측: 푸터 y=1760, 날개
        y=2338). 푸터 밑까지 내려가 보는 사람은 없으니 674장에서 그 두 칸이
        사실상 사라져 있었다. 밖으로 빼면 폰에서 본문 → 날개 → 푸터가 된다.
      */}
      <Stack direction="vertical" gap={6} padding={6} width="100%" hAlign="center">
        <Stack direction="horizontal" gap={6} justify="center" wrap="wrap" width="100%">
          {/*
            `.doc`는 **본문 칸에만** 붙는 타이포 스코프다. 제목 크기와 여백을
            `app/globals.css`가 이 클래스 아래로만 건다 — 안 가두면 사이드바·상단바·
            카드 글자까지 같이 끌려간다. 날개는 이 Stack의 형제라 자동으로 빠진다.
          */}
          <Stack className="doc" direction="vertical" gap={4} maxWidth={maxWidth} width="100%">
            {children}
          </Stack>
          {aside ? (
            /*
              날개가 본문을 따라 흐르지 않고 **화면에 붙어 있다.** 포인트 본문이
              길어서, 안 붙이면 관계망이 두 번째 문단쯤에서 위로 사라진다.
              `top`은 상단 바 높이만큼.
            */
            <Stack
              className="shell-aside"
              direction="vertical"
              gap={4}
              width={asideWidth}
              style={{
                position: 'sticky',
                top: 24,
                alignSelf: 'flex-start',
                // 날개가 화면보다 길면(카이사르는 관계가 41건이다) 붙여둔 채로는
                // 아래쪽에 손이 안 닿는다. 넘치는 만큼만 안에서 굴린다
                maxHeight: 'calc(100vh - 48px)',
                overflowY: 'auto',
                /*
                  **유령 스크롤바를 없앤다.** 날개가 596px인데 `scrollHeight`가 602로
                  나와 스크롤바가 섰다.

                  처음엔 서브픽셀이 쌓인 것으로 적었는데 **틀렸다.** 범인은 astryx
                  `Collapsible`의 트리거다 — 「관계 N건 더 보기」 한 줄이 상자는 17px인데
                  안의 줄상자가 23px이라 **6px이 밖으로 삐져나온다.** 트리거가 없는
                  객체에서는 0px이라 범인이 갈린다(실측 2026-08-19: 카이사르 6 · 키케로
                  379px 0 · 원로원 506px 0). 여백으로 흡수한다.
                */
                paddingBottom: 8,
              }}
            >
              {aside}
            </Stack>
          ) : null}
        </Stack>
      </Stack>

      {/*
        **푸터는 화면 끝에서 끝까지 가는 띠다.**

        River: 「맨 아래 이게 뭔가 본문이랑 같이 붙어 있는 느낌을 받아서 구분이 잘
        되지 않는다」. 맞다 — 앞 판은 푸터가 본문과 **같은 칸, 같은 폭, 같은 바탕**에
        있었고 사이에 가로줄 하나뿐이었다. 줄 하나는 「여기서 문단이 바뀝니다」라고
        말하지 「여기서 글이 끝납니다」라고는 말하지 않는다.

        그래서 셋을 바꿨다. 어느 하나만으로는 약하고, 셋이 같이 있어야 눈이 경계로 읽는다.
          - **바탕색이 다르다** — 본문 칸 밖으로 나와 화면 폭을 다 쓰는 띠가 된다
          - **글꼴이 다르다** — `.doc`를 뗐다. 명조로 읽던 사람에게 푸터는 고딕으로
            남고, 글자 크기를 키워도 푸터는 안 커진다. 읽는 글이 아니라 안내판이니까
          - **여백이 다르다** — 위로 넉넉히 띄운다. 붙어 있던 것이 문제였다

        띠는 화면 폭을 다 쓰되 **안쪽 글은 본문과 같은 폭으로 가둔다** — 왼쪽 끝이
        본문과 어긋나면 띠가 아니라 사고로 보인다.
      */}
      {/*
        **집중해서 읽기의 탈출구는 껍데기에 있어야 한다.**

        앞 판은 읽기 세 화면에만 붙어 있었다. 그런데 집중 모드는 `<html>` 속성이라
        **화면을 옮겨도 켜진 채로 따라간다** — 켜 놓고 객체나 FAQ로 넘어가면 상단
        바도 좌우도 없고 나갈 단추도 없어서 **644장 어디서도 못 빠져나온다**(객체
        화면을 검수하던 중 잡혔다). Esc를 받는 `ReadCards`도 읽기 화면에만 있다.

        페이지마다 한 줄씩 심는 대신 여기 한 번 둔다. 꺼져 있으면 아무것도 안 그리므로
        (`FocusExit`가 `null`을 낸다) 나머지 화면이 치르는 값이 없다.
      */}
      <FocusExit />

      {/*
        첫 접속 워크스루도 껍데기에 한 번 심는다(#2 후속). 안 본 사람에게만 마운트 후
        뜨고, 본 뒤엔 `null`이라 나머지 화면이 치르는 값이 없다(FocusExit와 같은 결).
        버전은 UPDATES 최신 날짜 — 주요 변화가 생기면 그 항목이 재노출을 켠다.
      */}
      <Promo />
      <Tour version={UPDATES[0]?.date ?? ''} />

      <div className="site-footer">
        {/*
          **푸터 안쪽은 본문보다 넓다.** 앞 판은 본문 폭(760)을 그대로 물려받았는데,
          그건 산문 한 줄에 맞춘 값이지 링크 격자에 맞춘 값이 아니다. 일곱 묶음을
          760 안에 넣으면 칸이 세 개로 쪼그라들어 줄이 들쭉날쭉해진다.

          `code.claude.com` 푸터도 본문보다 넓은 띠에 네 칸을 편다. 최소 1040으로
          두되 가운데 정렬은 그대로다(`.site-footer-in { margin: 0 auto }`).

          **앞선 결정을 뒤집은 것이다.** 「안쪽 글은 본문과 같은 폭으로 가둔다 —
          왼쪽 끝이 본문과 어긋나면 띠가 아니라 사고로 보인다」였는데, 그 판단은
          푸터가 링크 다섯 줄이던 때 것이다. 지금은 격자라 사정이 다르다.
        */}
        <div
          className="site-footer-in"
          style={{ maxWidth: Math.max(aside ? maxWidth + 24 + asideWidth : maxWidth, 1040) }}
        >
          {/*
            허브는 푸터의 다섯 장 칸을 접는다. 사이드바를 끄는 것과 같은 이유다 —
            갈림길에 갈림길을 또 놓지 않는다. `sidebar`가 그 신호를 이미 들고 있다
          */}
          <SiteFooter where={where} />
        </div>
      </div>
    </AppShell>
  )
}
