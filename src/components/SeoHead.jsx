import usePageMeta from '../hooks/usePageMeta';

/**
 * Declarative wrapper around usePageMeta for places where a hook call is awkward.
 * <SeoHead title="Music" description="…" image="/music5.png" canonicalPath="/music" />
 */
export default function SeoHead(props) {
  usePageMeta(props);
  return null;
}
