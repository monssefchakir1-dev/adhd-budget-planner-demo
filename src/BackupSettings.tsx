import { useEffect, useState } from "react";
import {
  canLinkBackupFolder,
  downloadBackupFile,
  getBackupMeta,
  linkBackupFolder,
  parseBackup,
  unlinkBackupFolder,
  writeAutoBackup,
} from "./backup";
import { t, type Lang } from "./i18n";
import { useBudget } from "./store";

function formatWhen(iso?: string, lang: Lang = "en") {
  if (!iso) return "";
  try {
    return new Date(iso).toLocaleString(lang === "ar" ? "ar" : lang);
  } catch {
    return iso;
  }
}

export function BackupSettingsCard({ lang }: { lang: Lang }) {
  const { state, restore } = useBudget();
  const [meta, setMeta] = useState(() => getBackupMeta());
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const folderOk = canLinkBackupFolder();
  const linked = Boolean(meta.folderName) && meta.target !== "app";

  useEffect(() => {
    const tick = () => setMeta(getBackupMeta());
    window.addEventListener("adhd-backup-changed", tick);
    return () => window.removeEventListener("adhd-backup-changed", tick);
  }, []);

  async function onLink() {
    setBusy(true);
    setNote(t(lang, "backupPickCloud"));
    if (!folderOk) {
      setBusy(false);
      setNote(t(lang, "backupUnsupported"));
      return;
    }
    const result = await linkBackupFolder("gdrive");
    setBusy(false);
    setMeta(getBackupMeta());
    if (result === "ok") {
      await writeAutoBackup(state);
      setMeta(getBackupMeta());
      setNote(t(lang, "backupLinkedOk"));
      return;
    }
    if (result === "unsupported") {
      setNote(t(lang, "backupUnsupported"));
      return;
    }
    setNote(t(lang, "backupDenied"));
  }

  async function onUnlink() {
    setBusy(true);
    await unlinkBackupFolder();
    setBusy(false);
    setMeta(getBackupMeta());
    setNote(t(lang, "backupUnlinked"));
  }

  async function onSaveNow() {
    setBusy(true);
    setNote("");
    if (linked) {
      const result = await writeAutoBackup(state);
      setMeta(getBackupMeta());
      setBusy(false);
      setNote(result === "ok" ? t(lang, "backupSavedOk") : t(lang, "backupSaveFail"));
      return;
    }
    downloadBackupFile(state);
    setMeta(getBackupMeta());
    setBusy(false);
    setNote(t(lang, "backupDownloadedOk"));
  }

  return (
    <article className="card backup-card">
      <p className="who">{t(lang, "backupTitle")}</p>
      <p className="subline">{t(lang, "backupLede")}</p>

      <div className="backup-warn" role="note">
        <p className="fine">{t(lang, "backupCloudHow")}</p>
      </div>

      {linked && meta.folderName ? (
        <p className="backup-status">
          {t(lang, "backupFolderOn").replace("{folder}", meta.folderName)}
          <br />
          {t(lang, "backupAutoOn")}
          {meta.lastSavedAt ? (
            <>
              <br />
              {t(lang, "backupLastSaved").replace("{when}", formatWhen(meta.lastSavedAt, lang))}
            </>
          ) : null}
        </p>
      ) : (
        <p className="fine">{t(lang, "backupFolderOff")}</p>
      )}

      <div className="stack">
        {folderOk && (
          linked ? (
            <button className="pill" type="button" disabled={busy} onClick={onUnlink}>
              {t(lang, "backupUnlink")}
            </button>
          ) : (
            <button className="solid" type="button" disabled={busy} onClick={onLink}>
              {t(lang, "backupLinkCloud")}
            </button>
          )
        )}
        <button className="pill" type="button" disabled={busy} onClick={onSaveNow}>
          {t(lang, "backupSaveNow")}
        </button>
        <label className="pill file">
          {t(lang, "backupRestore")}
          <input
            type="file"
            accept="application/json,.json"
            onChange={async (event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (!file) return;
              setBusy(true);
              try {
                const text = await file.text();
                const parsed = parseBackup(JSON.parse(text) as unknown);
                if (!parsed) {
                  setNote(t(lang, "backupRestoreFail"));
                  return;
                }
                restore(parsed.state);
                setNote(t(lang, "backupRestoreOk"));
              } catch {
                setNote(t(lang, "backupRestoreFail"));
              } finally {
                setBusy(false);
              }
            }}
          />
        </label>
      </div>
      {note ? <p className="fine">{note}</p> : null}
    </article>
  );
}
