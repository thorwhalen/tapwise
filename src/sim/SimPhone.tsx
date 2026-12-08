/**
 * The practice phone: draws a `SimState` and turns the learner's gestures into moves.
 *
 * It holds no navigation state of its own: the parent owns the state and gets `onMove` for a
 * gesture that does something and `onMiss` for one that does nothing. What each gesture does is
 * looked up in `movesFrom` (the single source of truth); this component only finds which element
 * a gesture started on (`data-key`).
 *
 * Help is drawn on top: a ring around the place to touch (`highlight`), a finger that shows the move
 * (`demo`), and a ripple wherever a finger lands, so every touch gets an answer at once.
 */
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import {
  Bookmark, Cake, ChefHat, ChevronRight, CircleHelp, Clock, Heart, House, Image, Leaf, Library, Mail, Menu,
  MessageCircle, Music, Newspaper, Search, Send, Settings, Soup, Star, User, type LucideIcon,
} from 'lucide-preact';
import { attachGestures } from '../gestures/attach';
import { DEFAULT_GESTURE_CONFIG, type Gesture } from '../gestures/recognizer';
import { SYSTEM_KEYS, type PlatformProfile } from '../platform/profiles';
import type { App, Block, Icon, Screen } from './schema';
import { currentScreen, movesFrom, type Move, type Phone, type SimState } from './state';

const ICONS: Record<Icon, LucideIcon> = {
  home: House, search: Search, library: Library, browse: Star, star: Star, heart: Heart, settings: Settings,
  person: User, mail: Mail, send: Send, help: CircleHelp, bookmark: Bookmark, clock: Clock, music: Music,
  leaf: Leaf, cake: Cake, soup: Soup, chat: MessageCircle, image: Image, newspaper: Newspaper, chef: ChefHat,
};

/** Why a gesture did nothing, so the coach can say something useful. */
export type MissReason =
  | 'nothing-there'
  | 'long-press'
  | 'unclear'
  /** a sideways slide that started too far in from the edge, where a back swipe would work */
  | 'edge-miss'
  /** a slide up that started above the home bar */
  | 'home-miss'
  /** one tap where a double tap would work */
  | 'double-tap-slow';

/** how far in from an edge (px) a slide still reads as a near miss of a back or home swipe */
const NEAR_MISS_PX = 110;

/** What the demonstration finger acts out; `scroll-up`/`scroll-down` when the target is off screen. */
export type DemoGesture = Move['gesture'] | 'scroll-up' | 'scroll-down';

export interface SimPhoneProps {
  phone: Phone;
  platform: PlatformProfile;
  state: SimState;
  onMove: (move: Move) => void;
  onMiss: (reason: MissReason) => void;
  /** a finger touched the practice phone */
  onTouch?: () => void;
  /** the move the coach expects next, to tell a near miss from a different try */
  expected?: Move | null;
  /** the move whose target gets a ring */
  highlight?: Move | null;
  /** the move the finger demonstrates */
  demo?: Move | null;
  /** ignore gestures (between steps) */
  paused?: boolean;
}

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

export function SimPhone({ phone, platform, state, onMove, onMiss, onTouch, expected, highlight, demo, paused }: SimPhoneProps) {
  const root = useRef<HTMLDivElement>(null);
  const live = useRef({ state, platform, onMove, onMiss, onTouch, expected, paused });
  live.current = { state, platform, onMove, onMiss, onTouch, expected, paused };
  const [ripples, setRipples] = useState<Array<{ id: number; x: number; y: number }>>([]);

  useEffect(() => {
    const el = root.current!;
    let rippleId = 0;

    /** keys under a viewport point, innermost first, skipping the invisible edge zones */
    function keysAt(client: { x: number; y: number }): string[] {
      const hit = document
        .elementsFromPoint(client.x, client.y)
        .find((e) => el.contains(e) && !(e as HTMLElement).dataset.zone && !e.closest('[data-overlay]'));
      const keys: string[] = [];
      for (let k = hit?.closest<HTMLElement>('[data-key]'); k && el.contains(k); k = k.parentElement?.closest<HTMLElement>('[data-key]')) {
        keys.push(k.dataset.key!);
      }
      return keys;
    }

    function scrollerAt(client: { x: number; y: number }): HTMLElement | null {
      const hit = document.elementsFromPoint(client.x, client.y).find((e) => el.contains(e) && e.closest('[data-scroll]'));
      return hit?.closest<HTMLElement>('[data-scroll]') ?? null;
    }

    function onGesture(g: Gesture, client: { x: number; y: number }) {
      const { state, platform, onMove, onMiss, paused } = live.current;
      if (paused) return;
      const gesture = platform.interpret(g);
      if (!gesture) return onMiss(g.kind === 'press' ? 'long-press' : 'nothing-there');
      /** why a gesture that did nothing came close to one that would have worked */
      const nearMiss = (moves: Move[], keys: string[]): MissReason => {
        // only a near miss of the move the coach is waiting for; anything else is just "nothing there"
        const want = live.current.expected?.gesture;
        if (g.kind === 'swipe') {
          const w = el.clientWidth;
          const h = el.clientHeight;
          if (want === 'edge-back' && gesture === 'swipe-right' && g.at.x < NEAR_MISS_PX) return 'edge-miss';
          if (want === 'edge-back' && gesture === 'swipe-left' && g.at.x > w - NEAR_MISS_PX && platform.backSwipes.some((b) => b.edge === 'right')) return 'edge-miss';
          if (want === 'home-swipe' && gesture === 'swipe-up' && g.at.y > h - NEAR_MISS_PX) return 'home-miss';
        }
        if (want === 'doubletap' && gesture === 'tap' && moves.some((m) => m.gesture === 'doubletap' && keys.includes(m.key))) return 'double-tap-slow';
        return 'nothing-there';
      };
      const moves = movesFrom(state, phone, platform);
      // the phone's own zones (the home bar, the edges) answer to their gesture wherever it starts
      if (gesture === 'edge-back' || gesture === 'home-swipe') {
        const m = moves.find((m) => m.gesture === gesture && m.key.startsWith('@'));
        return m ? onMove(m) : onMiss(nearMiss(moves, []));
      }
      for (const key of keysAt(client)) {
        const m = moves.find((m) => m.gesture === gesture && m.key === key);
        if (m) return onMove(m);
      }
      if ((gesture === 'swipe-up' || gesture === 'swipe-down') && g.kind === 'swipe') {
        // a drag on a list scrolls it (a mouse cannot scroll natively by dragging); not a miss
        const scroller = scrollerAt(client);
        if (scroller) {
          const calm = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
          scroller.scrollBy({ top: gesture === 'swipe-up' ? g.distance : -g.distance, behavior: calm ? 'auto' : 'smooth' });
          return;
        }
      }
      onMiss(nearMiss(moves, keysAt(client)));
    }

    return attachGestures(el, {
      onGesture,
      onUnclear: () => {
        if (!live.current.paused) live.current.onMiss('unclear');
      },
      onDown: (at) => {
        live.current.onTouch?.();
        const id = ++rippleId;
        setRipples((r) => [...r, { id, ...at }]);
        setTimeout(() => setRipples((r) => r.filter((x) => x.id !== id)), 600);
      },
      wantsDoubleTap: (client) => {
        const { state, platform } = live.current;
        const keys = keysAt(client);
        return movesFrom(state, phone, platform).some((m) => m.gesture === 'doubletap' && keys.includes(m.key));
      },
    });
  }, [phone]);

  // A screen reader's activation, a keyboard's Enter or Space: a click with no pointer gesture
  // behind it (detail 0) counts as a tap on that control, or as the slide up for the home bar.
  useEffect(() => {
    const el = root.current!;
    function activate(target: HTMLElement) {
      const { state, platform, onMove, paused } = live.current;
      if (paused) return;
      const moves = movesFrom(state, phone, platform);
      if (target.closest('[data-zone]')) {
        const m = moves.find((m) => m.gesture === 'home-swipe');
        if (m) onMove(m);
        return;
      }
      for (let k = target.closest<HTMLElement>('[data-key]'); k && el.contains(k); k = k.parentElement?.closest<HTMLElement>('[data-key]') ?? null) {
        const key = k.dataset.key;
        const m = moves.find((m) => m.gesture === 'tap' && m.key === key);
        if (m) return onMove(m);
      }
    }
    const onClick = (e: MouseEvent) => {
      if (e.detail === 0 && e.target instanceof HTMLElement) activate(e.target);
    };
    const onKey = (e: KeyboardEvent) => {
      if ((e.key === 'Enter' || e.key === ' ') && e.target instanceof HTMLElement && e.target.getAttribute('role') === 'button') {
        e.preventDefault();
        activate(e.target);
      }
    };
    el.addEventListener('click', onClick);
    el.addEventListener('keydown', onKey);
    return () => {
      el.removeEventListener('click', onClick);
      el.removeEventListener('keydown', onKey);
    };
  }, [phone]);

  return (
    <div
      ref={root}
      class={`sim sim-${platform.family} sim-nav-${platform.nav}`}
      data-testid="practice-phone"
      data-app={state.app ?? 'home'}
      data-screen={state.stack[state.stack.length - 1] ?? 'home'}
      role="group"
      aria-label="Practice phone"
      style={{ '--edge': `${DEFAULT_GESTURE_CONFIG.edge}px`, '--bottom-edge': `${DEFAULT_GESTURE_CONFIG.bottomEdge}px` }}
    >
      <StatusBar />
      <div class="sim-screen">
        {state.app ? <AppView phone={phone} platform={platform} state={state} /> : <HomeScreen apps={phone.apps} />}
      </div>
      <SystemNavArea platform={platform} />
      <div class="sim-overlay" data-overlay aria-hidden="true">
        {ripples.map((r) => (
          <span key={r.id} class="sim-ripple" style={{ left: `${r.x}px`, top: `${r.y}px` }} />
        ))}
        <Guide root={root} highlight={highlight ?? null} demo={demo ?? null} state={state} platform={platform} />
      </div>
    </div>
  );
}

function StatusBar() {
  return (
    <div class="sim-status" aria-hidden="true">
      <span>10:08</span>
      <span class="sim-status-right">▂▄▆ ▮</span>
    </div>
  );
}

function HomeScreen({ apps }: { apps: readonly App[] }) {
  return (
    <div class="sim-home">
      {apps.map((a) => (
        <div class="sim-app-icon" data-key={`app:${a.id}`} key={a.id} role="button" tabIndex={0}>
          <AppIcon app={a} />
          <span class="sim-app-label">{a.name}</span>
        </div>
      ))}
    </div>
  );
}

/** The phone's own navigation, as the profile draws it. */
function SystemNavArea({ platform }: { platform: PlatformProfile }) {
  switch (platform.nav) {
    case 'buttons':
      return (
        <div class="sim-navbar">
          <span class="sim-nav-button" data-key={SYSTEM_KEYS.backButton} role="button" tabIndex={0} aria-label="Back">
            <span class="sim-nav-back" />
          </span>
          <span class="sim-nav-button" data-key={SYSTEM_KEYS.homeButton} role="button" tabIndex={0} aria-label="Home">
            <span class="sim-nav-home" />
          </span>
          <span class="sim-nav-button" role="img" aria-label="Recent apps">
            <span class="sim-nav-recents" />
          </span>
        </div>
      );
    case 'gestures':
      return (
        <>
          <div class="sim-zone sim-edge-left" data-zone={SYSTEM_KEYS.edge} aria-hidden="true" />
          <div class="sim-zone sim-edge-right" data-zone={SYSTEM_KEYS.edge} aria-hidden="true" />
          <div class="sim-homebar" data-zone={SYSTEM_KEYS.homeBar} role="button" tabIndex={0} aria-label="Home bar: slide up to go home">
            <span class="sim-homebar-line" />
          </div>
        </>
      );
  }
}

function AppIcon({ app }: { app: App }) {
  const Glyph = ICONS[app.icon];
  return (
    <span class="sim-app-glyph" style={{ background: app.colour }} aria-hidden="true">
      <Glyph size={32} aria-hidden />
    </span>
  );
}

function AppView({ phone, platform, state }: { phone: Phone; platform: PlatformProfile; state: SimState }) {
  const app = phone.app(state.app!);
  const screen = currentScreen(state, phone)!;
  const previous = state.stack.length > 1 ? phone.screen(app.id, state.stack[state.stack.length - 2]) : null;
  const tabs = app.tabBar?.tabs ?? [];
  const side = app.tabBar?.position === 'side';
  const activeTab = tabs.find((t) => t.screen === state.stack[0])?.screen;

  const tabButton = (t: (typeof tabs)[number]) => {
    const Glyph = t.icon ? ICONS[t.icon] : null;
    return (
      <div class="sim-tab" data-key={`tab:${t.screen}`} key={t.screen} role="button" tabIndex={0} aria-current={t.screen === activeTab ? 'page' : undefined}>
        {Glyph && <Glyph size={22} aria-hidden />}
        <span>{t.label}</span>
      </div>
    );
  };

  return (
    <div class="sim-app">
      <header class="sim-header">
        <div class="sim-header-side">
          {previous && screen.back !== 'hidden' && (
            <div class="sim-back" data-key="back" role="button" tabIndex={0} aria-label={platform.backName}>
              {platform.backLabel(previous.title)}
            </div>
          )}
          {screen.menu && (
            <div class="sim-icon-button" data-key="menu" role="button" tabIndex={0} aria-label="Menu">
              <Menu size={26} aria-hidden />
            </div>
          )}
        </div>
        <div class="sim-title">{screen.title}</div>
        <div class="sim-header-side sim-header-end">
          {(screen.more?.length ?? 0) > 0 && (
            <div class="sim-icon-button sim-more" data-key="more" role="button" tabIndex={0} aria-label="More">
              {platform.moreGlyph}
            </div>
          )}
        </div>
      </header>
      {screen.topTabs && (
        <div class="sim-toptabs">
          {(app.topTabs?.[screen.topTabs] ?? []).map((t) => (
            <div class="sim-toptab" data-key={`toptab:${t.screen}`} key={t.screen} role="button" tabIndex={0} aria-current={t.screen === screen.id ? 'page' : undefined}>
              {t.label}
            </div>
          ))}
        </div>
      )}
      <div class={side ? 'sim-main sim-main-side' : 'sim-main'}>
        {side && <nav class="sim-rail">{tabs.map(tabButton)}</nav>}
        <div class="sim-body" data-scroll key={`${app.id}/${screen.id}`}>
          {(screen.body ?? []).map((b, i) => (
            <BlockView block={b} state={state} key={i} />
          ))}
        </div>
      </div>
      {!side && tabs.length > 0 && <nav class="sim-tabbar">{tabs.map(tabButton)}</nav>}
      {state.overlay && <div class="sim-scrim" data-key="scrim" role="button" tabIndex={0} aria-label="Close the menu" />}
      {state.overlay === 'drawer' && <Drawer app={app} current={screen} />}
      {state.overlay === 'more' && (
        <div class="sim-more-menu" role="menu">
          {(screen.more ?? []).map((m) => (
            <div class="sim-more-item" data-key={`item:${m.id}`} key={m.id} role="menuitem">
              {m.label}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function Drawer({ app, current }: { app: App; current: Screen }) {
  return (
    <nav class="sim-drawer" data-key="drawer">
      <div class="sim-drawer-title">{app.name}</div>
      {(app.drawer ?? []).map((l) => {
        const Glyph = l.icon ? ICONS[l.icon] : null;
        return (
          <div class="sim-drawer-item" data-key={`drawer:${l.screen}`} key={l.screen} role="button" tabIndex={0} aria-current={l.screen === current.id ? 'page' : undefined}>
            {Glyph && <Glyph size={22} aria-hidden />}
            <span>{l.label}</span>
          </div>
        );
      })}
    </nav>
  );
}

function BlockView({ block, state }: { block: Block; state: SimState }) {
  switch (block.kind) {
    case 'text':
      return <p class="sim-text">{block.text}</p>;
    case 'heading':
      return <h3 class="sim-heading">{block.text}</h3>;
    case 'row':
      return (
        <div class="sim-row" data-key={`row:${block.to}`} role="button" tabIndex={0}>
          <div class="sim-row-text">
            <span class="sim-row-label">{block.label}</span>
            {block.sub && <span class="sim-row-sub">{block.sub}</span>}
          </div>
          <ChevronRight size={22} aria-hidden />
        </div>
      );
    case 'photos': {
      const index = state.photo[block.id] ?? 0;
      return (
        <div class="sim-photos" data-key={`photos:${block.id}`} role="group" aria-roledescription="photos" aria-label={`Photo ${index + 1} of ${block.photos.length}`}>
          <div class="sim-photos-track" style={{ transform: `translateX(${-index * 100}%)` }}>
            {block.photos.map((p) => (
              <div class="sim-photo" key={p.id} style={{ background: p.paint }} role="img" aria-label={p.label} aria-hidden={block.photos.indexOf(p) !== index}>
                {state.liked.includes(p.id) && (
                  <span class="sim-liked" role="img" aria-label="Liked">
                    <Heart size={56} aria-hidden />
                  </span>
                )}
              </div>
            ))}
          </div>
          <div class="sim-photo-caption">
            {block.photos[index].label} · {index + 1} of {block.photos.length}
          </div>
        </div>
      );
    }
  }
}

/** Where on the practice phone a move is done, and how the finger should act it out. */
function targetOf(root: HTMLElement, move: Move, platform: PlatformProfile): { box: Box; gesture: DemoGesture } | null {
  // the overlay is laid out inside the phone's border: measure from there
  const phone = root.getBoundingClientRect();
  const ox = phone.left + root.clientLeft;
  const oy = phone.top + root.clientTop;
  const rel = (r: DOMRect): Box => ({ x: r.left - ox, y: r.top - oy, w: r.width, h: r.height });
  if (move.key === SYSTEM_KEYS.edge) {
    const edge = root.querySelector<HTMLElement>(platform.backSwipes[0]?.edge === 'right' ? '.sim-edge-right' : '.sim-edge-left');
    return edge ? { box: rel(edge.getBoundingClientRect()), gesture: move.gesture } : null;
  }
  if (move.key === SYSTEM_KEYS.homeBar) {
    const bar = root.querySelector<HTMLElement>('.sim-homebar');
    return bar ? { box: rel(bar.getBoundingClientRect()), gesture: move.gesture } : null;
  }
  const el = root.querySelector<HTMLElement>(`[data-key="${CSS.escape(move.key)}"]`);
  if (!el) return null;
  const r = el.getBoundingClientRect();
  const scroller = el.closest<HTMLElement>('[data-scroll]');
  if (scroller) {
    const s = scroller.getBoundingClientRect();
    if (r.top < s.top) return { box: rel(s), gesture: 'scroll-down' };
    if (r.bottom > s.bottom) return { box: rel(s), gesture: 'scroll-up' };
  }
  return { box: rel(r), gesture: move.gesture };
}

/** A box grown by `pad` on every side, kept within the phone's screen. */
function inside(b: Box, width: number, height: number, pad: number): Box {
  const x = Math.max(0, b.x - pad);
  const y = Math.max(0, b.y - pad);
  return { x, y, w: Math.min(width, b.x + b.w + pad) - x, h: Math.min(height, b.y + b.h + pad) - y };
}

function Guide({
  root,
  highlight,
  demo,
  state,
  platform,
}: {
  root: { current: HTMLDivElement | null };
  highlight: Move | null;
  demo: Move | null;
  state: SimState;
  platform: PlatformProfile;
}) {
  const [ring, setRing] = useState<Box | null>(null);
  const [finger, setFinger] = useState<{ box: Box; gesture: DemoGesture; moveKey: string } | null>(null);

  useLayoutEffect(() => {
    const measure = () => {
      const el = root.current;
      if (!el) return;
      const h = highlight ? targetOf(el, highlight, platform) : null;
      setRing(h ? inside(h.box, el.clientWidth, el.clientHeight, 6) : null);
      const d = demo ? targetOf(el, demo, platform) : null;
      setFinger(d && demo ? { ...d, moveKey: demo.key } : null);
    };
    measure();
    const scrollers = root.current?.querySelectorAll('[data-scroll]') ?? [];
    scrollers.forEach((s) => s.addEventListener('scroll', measure, { passive: true }));
    // the phone changes size when hints appear above it: measure again
    const resize = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    if (root.current) resize?.observe(root.current);
    return () => {
      scrollers.forEach((s) => s.removeEventListener('scroll', measure));
      resize?.disconnect();
    };
  }, [highlight, demo, state, platform, root]);

  return (
    <>
      {ring && (
        <span
          class="sim-ring"
          data-testid="hint-ring"
          style={{ left: `${ring.x}px`, top: `${ring.y}px`, width: `${ring.w}px`, height: `${ring.h}px` }}
        />
      )}
      {finger && <Finger {...finger} />}
    </>
  );
}

/** The demonstration finger: starts where the move starts and travels the way it goes. */
function Finger({ box, gesture, moveKey }: { box: Box; gesture: DemoGesture; moveKey: string }) {
  const cx = box.x + box.w / 2;
  const cy = box.y + box.h / 2;
  const travel = Math.max(80, Math.min(160, box.w * 0.5));
  const plan: Record<DemoGesture, { x: number; y: number; dx: number; dy: number }> = {
    tap: { x: cx, y: cy, dx: 0, dy: 0 },
    doubletap: { x: cx, y: cy, dx: 0, dy: 0 },
    'swipe-left': { x: cx + travel / 2, y: cy, dx: -travel, dy: 0 },
    'swipe-right': { x: cx - travel / 2, y: cy, dx: travel, dy: 0 },
    'swipe-up': { x: cx, y: cy + travel / 2, dx: 0, dy: -travel },
    'swipe-down': { x: cx, y: cy - travel / 2, dx: 0, dy: travel },
    'edge-back': box.x < 50 ? { x: box.x + 12, y: cy, dx: 160, dy: 0 } : { x: box.x + box.w - 12, y: cy, dx: -160, dy: 0 },
    'home-swipe': { x: cx, y: cy, dx: 0, dy: -170 },
    'scroll-up': { x: cx, y: box.y + box.h * 0.75, dx: 0, dy: -box.h * 0.45 },
    'scroll-down': { x: cx, y: box.y + box.h * 0.3, dx: 0, dy: box.h * 0.45 },
  };
  const p = plan[gesture];
  const length = Math.hypot(p.dx, p.dy);
  return (
    <>
      {length > 0 && (
        // a dashed trail from where the finger starts to where it ends: the direction, even with motion reduced
        <span
          class="sim-trail"
          style={{ left: `${p.x}px`, top: `${p.y}px`, width: `${length}px`, transform: `rotate(${Math.atan2(p.dy, p.dx)}rad)` }}
        />
      )}
      <span
        class={`sim-finger sim-finger-${gesture}`}
        data-testid="demo-finger"
        data-demo-gesture={gesture}
        data-demo-key={moveKey}
        style={{ left: `${p.x}px`, top: `${p.y}px`, '--dx': `${p.dx}px`, '--dy': `${p.dy}px` }}
      />
    </>
  );
}
