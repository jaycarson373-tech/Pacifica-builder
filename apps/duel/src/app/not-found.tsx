import { Chrome } from "@/components/chrome";

export default function NotFound() {
  return (
    <Chrome active={null}>
      <section className="py-24">
        <h1 className="display text-4xl">That duel doesn&apos;t exist</h1>
        <p className="mt-3 text-ink-2">The link may be mistyped, or the duel was stored in memory on a server that restarted.</p>
        <a className="btn mt-6" href="/">
          Create a new duel
        </a>
      </section>
    </Chrome>
  );
}
