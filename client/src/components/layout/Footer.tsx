import { Link } from "react-router-dom";
import { copy } from "../../i18n";
import { Logo } from "./Logo";

export function Footer() {
  return (
    <footer className="mt-24 border-t border-line bg-surface/60">
      <div className="container-page py-14">
        <div className="grid gap-10 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
          <div>
            <Logo />
            <p className="mt-4 max-w-xs text-sm leading-relaxed text-muted">{copy.footer.blurb}</p>
            <div className="mt-5 flex flex-wrap gap-1.5">
              {copy.footer.stack.map((item) => (
                <span key={item} className="chip bg-surface">
                  {item}
                </span>
              ))}
            </div>
          </div>

          <FooterColumn title={copy.footer.exploreTitle}>
            <Link to="/recommend">{copy.nav.recommend}</Link>
            <Link to="/types">{copy.nav.types}</Link>
            <Link to="/climate">{copy.nav.climate}</Link>
            <Link to="/explore">{copy.nav.explore}</Link>
          </FooterColumn>

          <FooterColumn title={copy.footer.modelTitle}>
            <Link to="/methodology">{copy.nav.methodology}</Link>
            <Link to="/limitations">{copy.nav.limitations}</Link>
            <Link to="/methodology#scoring">{copy.methodology.sections.scoring}</Link>
          </FooterColumn>

          <FooterColumn title={copy.footer.projectTitle}>
            <a
              href="https://github.com/Kosey-Metloug/travelmind"
              target="_blank"
              rel="noreferrer noopener"
            >
              {copy.footer.github}
            </a>
            <a
              href="https://github.com/Kosey-Metloug/travelmind#readme"
              target="_blank"
              rel="noreferrer noopener"
              title="README and API documentation"
            >
              {copy.footer.readme}
            </a>
            <a href="#top">{copy.footer.backToTop}</a>
          </FooterColumn>
        </div>

        <div className="mt-12 flex flex-col gap-3 border-t border-line pt-6 text-xs leading-relaxed text-muted md:flex-row md:items-center md:justify-between">
          <p>{copy.footer.credits}</p>
          <p className="shrink-0">
            {copy.footer.built} {copy.footer.rights}
          </p>
        </div>
      </div>
    </footer>
  );
}

function FooterColumn({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <h3 className="text-[0.6875rem] font-extrabold tracking-[0.16em] text-muted uppercase">
        {title}
      </h3>
      <div className="mt-4 flex flex-col gap-2.5 text-sm font-semibold text-ink-soft [&_a]:w-fit [&_a:hover]:text-brand">
        {children}
      </div>
    </div>
  );
}
