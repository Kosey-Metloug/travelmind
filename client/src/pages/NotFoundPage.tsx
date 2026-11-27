import { copy } from "../i18n";
import { Seo } from "../hooks/useSeo";
import { ButtonLink } from "../components/ui/Button";

export default function NotFoundPage() {
  return (
    <>
      <Seo
        title={`${copy.notFound.eyebrow} — ${copy.meta.siteName}`}
        description={copy.notFound.body}
        path="/404"
      />
      <section className="container-page grid-paper flex min-h-[62vh] flex-col items-center justify-center py-20 text-center">
        <p className="font-display text-7xl leading-none font-light text-brand/30">
          {copy.notFound.eyebrow}
        </p>
        <h1 className="text-balance mt-4 max-w-xl text-3xl leading-tight font-semibold sm:text-4xl">
          {copy.notFound.title}
        </h1>
        <p className="mt-3 max-w-md text-sm leading-relaxed text-muted">{copy.notFound.body}</p>
        <ButtonLink to="/" className="mt-7">
          {copy.notFound.cta}
        </ButtonLink>
      </section>
    </>
  );
}
