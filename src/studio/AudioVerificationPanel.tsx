import RajServerPanel from "./RajServerPanel";
import {
  storeAudioVerification,
  verificationSettings,
  type AudioVerificationState,
} from "./tts/verification/settings";

export default function AudioVerificationPanel({
  disabled,
  value,
  onChange,
}: {
  disabled: boolean;
  value: AudioVerificationState;
  onChange: (state: AudioVerificationState) => void;
}) {
  const change = (enabled: boolean, engine: AudioVerificationState["engine"]) => {
    const next = verificationSettings(enabled, engine);
    storeAudioVerification(next);
    onChange(next);
  };
  return (
    <div className="mt-2 text-[12px] text-slate-300">
      <div className="flex flex-wrap items-center gap-2">
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={value.enabled}
            disabled={disabled}
            onChange={(event) => change(event.target.checked, value.engine)}
            className="size-3.5 accent-sky-500"
          />
          Verify audio
        </label>
        <select
          aria-label="Audio verification model"
          disabled={disabled}
          value={value.engine}
          onChange={(event) =>
            change(value.enabled, event.target.value === "raj" ? "raj" : "tinyasr")
          }
          className="rounded-md border border-slate-600 bg-[#151a22] px-1.5 py-1 text-xs text-slate-200 disabled:opacity-50"
        >
          <option value="tinyasr">TinyASR · In browser</option>
          <option value="raj">Raj 0.6B · Local server</option>
        </select>
      </div>
      {value.enabled &&
        (value.engine === "raj" ? (
          <RajServerPanel
            disabled={disabled}
            onServerChange={(server) => onChange({ ...value, server })}
          />
        ) : (
          <p className="mt-1 text-slate-400">
            TinyASR checks each take against the script in this browser. The first check downloads a
            language pack (about 30–40 MB). Paid voices are checked once.
          </p>
        ))}
    </div>
  );
}
