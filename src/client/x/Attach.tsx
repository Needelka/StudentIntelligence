import { useRef, useState } from "react";
import { useI18n } from "../i18n";

export type Picked = { name: string; data: string };
const ACCEPT = ".pdf,.docx,.png,.jpg,.jpeg,.webp,.gif,.txt,.md,.csv,.json,.js,.jsx,.ts,.tsx,.py,.java,.c,.cpp,.h,.cs,.go,.rs,.rb,.php,.swift,.kt,.html,.css,.sql,.xml,.yml,.yaml,.ipynb,.sh,.ino";

const base64 = (f: File) =>
  new Promise<string>((ok, no) => {
    const r = new FileReader();
    r.onload = () => ok(String(r.result).split(",")[1] ?? "");
    r.onerror = () => no(r.error);
    r.readAsDataURL(f);
  });

/** Splits a saved message into what the student typed and the names of the files sent with it. */
export function splitFiles(content: string) {
  const parts = content.split(/\n*\[\[file:([^\]\n]*)\]\]\n?/);
  return { text: parts[0]!.trim(), files: parts.filter((_, i) => i % 2 === 1) };
}

export function useAttach() {
  const { t } = useI18n();
  const [files, setFiles] = useState<Picked[]>([]);
  const [problem, setProblem] = useState("");
  const add = async (list: FileList | File[]) => {
    setProblem("");
    const next = [...files];
    for (const f of Array.from(list)) {
      if (next.length >= 3) setProblem(t("x.file.many"));
      else if (f.size > 4 * 1024 * 1024) setProblem(t("x.file.big", { n: f.name }));
      else if (!ACCEPT.split(",").some((e) => f.name.toLowerCase().endsWith(e))) setProblem(t("x.file.type", { n: f.name }));
      else next.push({ name: f.name, data: await base64(f) });
    }
    setFiles(next);
  };
  return { files, setFiles, add, problem };
}

export function FileChips({ names, remove }: { names: string[]; remove?: (i: number) => void }) {
  const { t } = useI18n();
  if (!names.length) return null;
  return (
    <span className="x-files">
      {names.map((n, i) => (
        <span key={`${n}-${i}`} className="x-file">
          <b>{n.split(".").pop()!.slice(0, 4).toUpperCase()}</b>
          <span>{n}</span>
          {remove && (
            <button type="button" aria-label={t("x.file.remove")} onClick={() => remove(i)}>
              ×
            </button>
          )}
        </span>
      ))}
    </span>
  );
}

export function AttachButton({ add, disabled }: { add: (f: FileList) => void; disabled?: boolean }) {
  const { t } = useI18n();
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <button type="button" className="x-clip" disabled={disabled} aria-label={t("x.file.add")} title={t("x.file.add")} onClick={() => input.current?.click()}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M20 11.5 12.2 19.3a5 5 0 0 1-7.1-7.1l8.3-8.3a3.4 3.4 0 0 1 4.8 4.8l-8.3 8.3a1.7 1.7 0 0 1-2.4-2.4l7.6-7.6" />
        </svg>
      </button>
      <input
        ref={input}
        type="file"
        hidden
        multiple
        accept={ACCEPT}
        onChange={(e) => {
          if (e.target.files) add(e.target.files);
          e.target.value = "";
        }}
      />
    </>
  );
}
