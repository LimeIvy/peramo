import { useUiLocaleStore } from "@/common/stores/uiLocaleStore";
import { studyMessages } from "./studyMessages";
import { useLayoutEffect, useRef } from "react";
import { StudyCandidateList, type StudyCandidateListProps } from "./StudyCandidateList";
import { StudyPracticePanel, type StudyPracticePanelProps } from "./StudyPracticePanel";

type StudyScreenProps = StudyCandidateListProps & {
  practice: StudyPracticePanelProps | null;
};

export function StudyScreen({ practice, onSelect, ...list }: StudyScreenProps) {
  const locale = useUiLocaleStore((state) => state.locale);
  const labels = studyMessages[locale];
  const scrollArea = useRef<HTMLDivElement>(null);
  const practiceArea = useRef<HTMLElement>(null);
  const lastSelection = useRef<{ focus: HTMLElement | null; scrollTop: number } | null>(null);
  const isPracticing = practice !== null;

  useLayoutEffect(() => {
    if (isPracticing) {
      scrollArea.current?.scrollTo({ top: 0 });
      practiceArea.current?.focus({ preventScroll: true });
      return;
    }
    if (lastSelection.current) {
      scrollArea.current?.scrollTo({ top: lastSelection.current.scrollTop });
      lastSelection.current.focus?.focus({ preventScroll: true });
      lastSelection.current = null;
    }
  }, [isPracticing]);

  return (
    <div ref={scrollArea} className="h-full min-h-0 flex-1 overflow-y-auto bg-button-muted text-button-text [scrollbar-gutter:stable]">
      <div className="mx-auto max-w-2xl px-4 pt-6 pb-8 sm:px-6 sm:pt-8">
        <h1 className="mb-5 text-2xl font-bold sm:text-3xl">{labels.title}</h1>
        <div hidden={isPracticing}>
          <StudyCandidateList
            {...list}
            onSelect={(id) => {
              const active = document.activeElement;
              lastSelection.current = {
                focus: active instanceof HTMLElement ? active : null,
                scrollTop: scrollArea.current?.scrollTop ?? 0,
              };
              onSelect(id);
            }}
          />
        </div>
        {practice && (
          <section ref={practiceArea} aria-label={labels.practice} tabIndex={-1} className="outline-none">
            <StudyPracticePanel {...practice} />
          </section>
        )}
      </div>
    </div>
  );
}
