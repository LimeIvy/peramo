import { Modal } from "@heroui/react";
import { isTauri } from "@tauri-apps/api/core";
import { open } from "@tauri-apps/plugin-shell";
import { useEffect, useState, type MouseEvent } from "react";
import { FaGithub } from "react-icons/fa";
import AppButton from "@/common/components/ui/button";
import { defineMessages, type UiLocale } from "@/common/stores/uiLocaleStore";

const licensesUrl = "https://github.com/LimeIvy/peramo/blob/main/THIRD_PARTY_NOTICES.md";

const labels = defineMessages({
  title: ["アプリ情報", "About Peramo", "关于 Peramo", "Peramo 정보", "Über Peramo", "Acerca de Peramo", "À propos de Peramo", "Informazioni su Peramo", "О Peramo"],
  version: ["バージョン", "Version", "版本", "버전", "Version", "Versión", "Version", "Versione", "Версия"],
  licensesLink: [
    "GitHubでライセンス一覧を開く",
    "Open the license list on GitHub",
    "在 GitHub 上查看许可证列表",
    "GitHub에서 라이선스 목록 열기",
    "Lizenzliste auf GitHub öffnen",
    "Abrir la lista de licencias en GitHub",
    "Voir les licences sur GitHub",
    "Apri l’elenco delle licenze su GitHub",
    "Открыть список лицензий на GitHub",
  ],
  terms: ["利用規約", "Terms of use", "使用条款", "이용 약관", "Nutzungsbedingungen", "Condiciones de uso", "Conditions d’utilisation", "Condizioni d’uso", "Условия использования"],
  openError: [
    "ブラウザーを開けませんでした。時間をおいて再試行してください。",
    "Could not open the browser. Try again in a moment.",
    "无法打开浏览器，请稍后重试。",
    "브라우저를 열 수 없습니다. 잠시 후 다시 시도하세요.",
    "Der Browser konnte nicht geöffnet werden. Versuche es später erneut.",
    "No se pudo abrir el navegador. Inténtalo de nuevo más tarde.",
    "Impossible d’ouvrir le navigateur. Réessayez dans un instant.",
    "Impossibile aprire il browser. Riprova tra poco.",
    "Не удалось открыть браузер. Повторите попытку позже.",
  ],
  close: ["閉じる", "Close", "关闭", "닫기", "Schließen", "Cerrar", "Fermer", "Chiudi", "Закрыть"],
});

async function loadBundledTerms(signal: AbortSignal): Promise<string | null> {
  const response = await fetch(`${import.meta.env.BASE_URL}third-party-licenses/terms-of-use.txt`, { signal });
  if (!response.ok || response.headers.get("content-type")?.startsWith("text/html")) return null;
  const text = await response.text();
  return text.trim() ? text : null;
}

function TermsDialog({ title, closeLabel, terms }: {
  title: string;
  closeLabel: string;
  terms: string;
}) {
  return (
    <Modal>
      <AppButton variant="secondary">{title}</AppButton>
      <Modal.Backdrop>
        <Modal.Container size="lg" scroll="inside">
          <Modal.Dialog className="rounded-3xl bg-button-surface text-button-text shadow-secondary">
            {({ close }) => (
              <>
                <Modal.Header>
                  <Modal.Heading className="text-lg font-bold">{title}</Modal.Heading>
                </Modal.Header>
                <Modal.Body>
                  <pre className="rounded-xl bg-button-muted p-4 text-sm leading-relaxed whitespace-pre-wrap wrap-anywhere">{terms}</pre>
                </Modal.Body>
                <Modal.Footer>
                  <AppButton variant="secondary" onPress={close}>{closeLabel}</AppButton>
                </Modal.Footer>
              </>
            )}
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </Modal>
  );
}

export default function AppInformationSettings({ locale, version, loadTerms = loadBundledTerms }: {
  locale: UiLocale;
  version: string | null;
  loadTerms?: (signal: AbortSignal) => Promise<string | null>;
}) {
  const text = labels[locale];
  const [terms, setTerms] = useState<string | null>(null);
  const [linkFailed, setLinkFailed] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    void loadTerms(controller.signal).then((value) => {
      if (!controller.signal.aborted) setTerms(value);
    }).catch((error) => {
      if (!controller.signal.aborted) console.error("Could not read the bundled terms of use", error);
    });
    return () => controller.abort();
  }, [loadTerms]);

  function openLicenses(event: MouseEvent<HTMLAnchorElement>) {
    if (!isTauri()) return;
    event.preventDefault();
    setLinkFailed(false);
    void open(licensesUrl).catch(() => setLinkFailed(true));
  }

  return (
    <section className="space-y-4 rounded-3xl border border-button-border bg-button-surface p-5 shadow-secondary sm:p-6">
      <h2 className="text-base font-bold">{text.title}</h2>
      {version && (
        <dl className="flex items-baseline gap-3 text-sm">
          <dt className="text-slate-600">{text.version}</dt>
          <dd className="font-semibold tabular-nums">{version}</dd>
        </dl>
      )}
      <div className="flex flex-wrap gap-3">
        <a
          href={licensesUrl}
          target="_blank"
          rel="noreferrer"
          aria-label={text.licensesLink}
          onClick={openLicenses}
          className="inline-flex min-h-12 items-center gap-2 rounded-button border border-button-border bg-button-surface px-5 text-base font-black text-button-text shadow-secondary hover:brightness-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          <FaGithub aria-hidden="true" size={20} className="shrink-0" />
          GitHub
        </a>
        {terms && <TermsDialog title={text.terms} closeLabel={text.close} terms={terms} />}
      </div>
      {linkFailed && <p role="alert" className="text-sm text-red-700">{text.openError}</p>}
    </section>
  );
}
