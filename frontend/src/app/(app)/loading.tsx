import BrandLoader from "@/components/BrandLoader";

/** Shown in the page while it is still on its way: only the dial, and only if it takes a moment. */
export default function Loading() {
  return <BrandLoader inline delayed />;
}
