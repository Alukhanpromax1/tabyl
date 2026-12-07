import * as I from '../../illustrations';
import { Logo } from '../../components/Logo';
import { ThemeToggle } from '../../components/TopBar';

/** Dev-only review sheet: every illustration side by side (section 5 quality bar). */
export default function Gallery() {
  const items: [string, React.ReactNode][] = [
    ['HeroCity', <I.HeroCity className="w-full" />],
    ['OnboardTag', <I.OnboardTag className="w-full" />],
    ['OnboardPhone', <I.OnboardPhone className="w-full" />],
    ['OnboardShield', <I.OnboardShield className="w-full" />],
    ['FinderWelcome', <I.FinderWelcome className="w-full" />],
    ['CalmBreath', <div className="relative h-48 overflow-hidden rounded-2xl"><I.CalmBreath className="absolute inset-0 h-full w-full" /></div>],
    ['EmptyHistory', <I.EmptyHistory className="w-full" />],
    ['EmptyHelpers', <I.EmptyHelpers className="w-full" />],
    ['FoundCelebration', <I.FoundCelebration className="w-full" animate={false} />],
    ['LostRadar', <div className="rounded-2xl bg-alarm p-4 text-on-alarm"><I.LostRadar className="mx-auto w-40" /></div>],
    ['PatternBg', <div className="relative h-48 rounded-2xl bg-surface"><I.PatternBg /></div>],
    ['ChildAvatar', <I.ChildAvatar className="w-24" />],
  ];
  return (
    <main className="mx-auto max-w-6xl p-4">
      <div className="mb-4 flex items-center justify-between">
        <Logo />
        <ThemeToggle />
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {items.map(([name, el]) => (
          <figure key={name} className="rounded-[20px] bg-surface p-4 shadow-soft">
            {el}
            <figcaption className="mt-2 text-sm text-muted">{name}</figcaption>
          </figure>
        ))}
      </div>
    </main>
  );
}
