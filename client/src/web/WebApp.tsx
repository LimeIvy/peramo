import { useUiMessages } from "@/common/data/uiMessages";
export default function WebApp() {
  const labels = useUiMessages();
  return (
    <main className="flex min-h-screen flex-col items-center gap-4 p-8">
      <h1 className="text-3xl font-bold">Peramo</h1>
      <p className="text-slate-500">{labels.desktop}</p>
    </main>
  );
}
