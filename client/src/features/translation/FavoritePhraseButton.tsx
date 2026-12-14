import { useEffect, useState } from "react";
import { Star } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { useUiLocaleStore } from "@/common/stores/uiLocaleStore";
import { translationMessages } from "./translationMessages";
import { sameFavorite, useTranslationFavorites, type FavoritePhrase } from "./translationFavorites";

export function FavoritePhraseButton({ phrase }: { phrase: FavoritePhrase }) {
  const labels = useUiLocaleStore((state) => translationMessages[state.locale]);
  const reduceMotion = useReducedMotion();
  const saved = useTranslationFavorites((state) => state.favorites.some((item) => sameFavorite(item, phrase)));
  const toggle = useTranslationFavorites((state) => state.toggle);
  const load = useTranslationFavorites((state) => state.load);
  const [saveFailed, setSaveFailed] = useState(false);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    void load().catch(() => {
      // Clicking the star retries the load and reports any failure.
    });
  }, [load]);

  return (
    <div className="shrink-0 text-right">
      <motion.span
        className="inline-flex align-middle"
        whileTap={reduceMotion || pending ? undefined : { scale: 0.92 }}
        transition={{ type: "spring", stiffness: 500, damping: 32 }}
      >
        <button
          type="button"
          aria-label={labels.favorite}
          aria-pressed={saved}
          title={labels.favorite}
          disabled={pending}
          onClick={async () => {
            setPending(true);
            try {
              await toggle(phrase);
              setSaveFailed(false);
            } catch {
              setSaveFailed(true);
            } finally {
              setPending(false);
            }
          }}
          className="grid size-9 shrink-0 cursor-pointer place-items-center rounded-full text-slate-600 hover:bg-black/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800 aria-pressed:text-yellow-700"
        >
          <Star aria-hidden="true" size={18} className={saved ? "fill-yellow-300" : undefined} />
        </button>
      </motion.span>
      {saveFailed && <p role="alert" className="max-w-32 text-sm text-red-800">{labels.favoriteFailed}</p>}
    </div>
  );
}
