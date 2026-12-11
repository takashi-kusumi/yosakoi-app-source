"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { FEE_KINDS, NO_ROLE_KEY, feeCategoryColumns, feeKindHasEvent, feeKindHasPriceTable, feeKindRoleFromFestival, priceRoleRows } from "@/lib/feeRules";

export type FeeEventOption = { id: string; title: string; type: string; dateLabel: string };
export type FeeMemberOption = { id: string; name: string };
export type FeeSurveyOption = { eventId: string; surveyTitle: string; question: string; options: { id: string; label: string }[] };

export type FeeFormInitial = {
  title: string;
  kind: string;
  eventId: string;
  dueDate: string;
  paymentInfo: string;
  prices: Record<string, Record<string, number>>;
  partialAdjust: number;
  lodgingAmount: number;
  lodgingOptionId: string;
};

const inputBase = "rounded-lg border border-neutral-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-orange-400";
const input = `w-full ${inputBase}`;
const label = "mb-1 block text-xs font-bold text-neutral-600";

const KIND_EVENT_TYPE: Record<string, string> = { FESTIVAL: "FESTIVAL", PARTY: "PARTY", ANNUAL: "FESTIVAL", COSTUME: "FESTIVAL" };

export function FeeChargeForm({
  chargeId,
  initial,
  events,
  surveys,
  members = [],
}: {
  /** 直すときだけ。種類と対象の予定は変えられない */
  chargeId?: string;
  initial: FeeFormInitial;
  events: FeeEventOption[];
  surveys: FeeSurveyOption[];
  /** 個別に請求する人の候補（新しく作るときだけ） */
  members?: FeeMemberOption[];
}) {
  const router = useRouter();
  const editing = !!chargeId;
  const [f, setF] = useState(initial);
  const [partialSign, setPartialSign] = useState<"minus" | "plus">(initial.partialAdjust > 0 ? "plus" : "minus");
  const [partialAbs, setPartialAbs] = useState(String(Math.abs(initial.partialAdjust) || ""));
  const [lodging, setLodging] = useState(initial.lodgingAmount ? String(initial.lodgingAmount) : "");
  const [prices, setPrices] = useState<Record<string, Record<string, string>>>(() => {
    const out: Record<string, Record<string, string>> = {};
    for (const [role, row] of Object.entries(initial.prices)) {
      out[role] = Object.fromEntries(Object.entries(row).map(([c, n]) => [c, String(n)]));
    }
    return out;
  });
  // 個別に請求する人（選んだ人 → 金額。空欄はきまりから自動）
  const [mode, setMode] = useState<"table" | "individual">(
    chargeId
      ? Object.keys(initial.prices).length === 0
        ? "individual"
        : "table"
      : initial.kind === "COSTUME"
        ? "individual"
        : "table"
  );
  const [picked, setPicked] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const hasEvent = feeKindHasEvent(f.kind);
  // 請求のしかた: table=金額のきまり（表）で計算 / individual=選んだ人だけに、人ごとの金額で請求
  const canChoose = f.kind === "ANNUAL" || f.kind === "COSTUME";
  const noTableKind = !feeKindHasPriceTable(f.kind);
  const individual = noTableKind || (canChoose && mode === "individual");
  const hasTable = !individual;
  const isOther = noTableKind;
  const roleFromFestival = feeKindRoleFromFestival(f.kind);
  const rows = useMemo(() => priceRoleRows(f.kind), [f.kind]);
  const eventChoices = events.filter((e) => e.type === KIND_EVENT_TYPE[f.kind]);
  const surveyChoices = surveys.filter((s) => s.eventId === f.eventId);

  function setPrice(role: string, cat: string, v: string) {
    setPrices((p) => ({ ...p, [role]: { ...(p[role] ?? {}), [cat]: v.replace(/[^\d]/g, "") } }));
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    const partial = f.kind === "FESTIVAL" ? (partialSign === "minus" ? -1 : 1) * Number(partialAbs || 0) : 0;
    const body = {
      title: f.title,
      kind: f.kind,
      eventId: f.eventId,
      dueDate: f.dueDate,
      paymentInfo: f.paymentInfo,
      prices: individual ? {} : prices,
      individualOnly: individual,
      partialAdjust: partial,
      lodgingAmount: hasEvent ? Number(lodging || 0) : 0,
      lodgingOptionId: f.lodgingOptionId,
      people: Object.entries(picked).map(([memberId, a]) => ({ memberId, amount: a === "" ? null : Number(a) })),
    };
    try {
      const res = await fetch(editing ? `/api/fees/${chargeId}` : "/api/fees", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.error ?? "保存できませんでした");
      const id = editing ? chargeId : data.id;
      const msg = editing ? `保存しました（${data.changed}人の金額を計算し直しました）` : `請求を作りました（${data.count}人が対象です）`;
      router.push(`/fees/${id}?ok=${encodeURIComponent(msg)}`);
      router.refresh();
    } catch (err) {
      setBusy(false);
      setError(err instanceof Error ? err.message : "保存できませんでした");
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <section className="space-y-3 rounded-2xl border border-neutral-200 bg-white p-4 shadow-sm">
        <div>
          <label className={label}>種類</label>
          <select
            className={input}
            value={f.kind}
            disabled={editing}
            onChange={(e) => {
              setF({ ...f, kind: e.target.value, eventId: "", lodgingOptionId: "" });
              setMode(e.target.value === "COSTUME" ? "individual" : "table");
            }}
          >
            {FEE_KINDS.map((k) => (
              <option key={k.value} value={k.value}>
                {k.label}
              </option>
            ))}
          </select>
        </div>
        {hasEvent && (
          <div>
            <label className={label}>対象の予定（参加の人が対象になります）</label>
            <select
              className={input}
              value={f.eventId}
              disabled={editing}
              onChange={(e) => {
                const ev = events.find((x) => x.id === e.target.value);
                setF({ ...f, eventId: e.target.value, lodgingOptionId: "", title: f.title || (ev ? `${ev.title} ${f.kind === "PARTY" ? "会費" : "参加費"}` : "") });
              }}
            >
              <option value="">選んでください</option>
              {eventChoices.map((ev) => (
                <option key={ev.id} value={ev.id}>
                  {ev.dateLabel}　{ev.title}
                </option>
              ))}
            </select>
            {eventChoices.length === 0 && <p className="mt-1 text-[11px] text-neutral-400">この種類の予定がまだありません。</p>}
          </div>
        )}
        {canChoose && !editing && (
          <div>
            <label className={label}>だれに、いくら請求しますか？</label>
            <div className="space-y-1.5">
              {([
                ["table", "金額のきまり（表）で、まとめて請求する", f.kind === "ANNUAL" ? "全員に、区分ごとの金額で請求します。" : "選んだ人に、区分ごとの金額で請求します。"],
                ["individual", "選んだ人だけに、人ごとの金額で請求する", "名前にチェックを入れて、1人ずつ金額を入れます。"],
              ] as const).map(([v, t, d]) => (
                <label key={v} className={`flex cursor-pointer items-start gap-2 rounded-xl border px-3 py-2.5 ${mode === v ? "border-orange-400 bg-orange-50" : "border-neutral-200 bg-white"}`}>
                  <input type="radio" name="mode" className="mt-1 h-4 w-4" checked={mode === v} onChange={() => setMode(v)} />
                  <span>
                    <span className="block text-sm font-bold text-neutral-800">{t}</span>
                    <span className="block text-[11px] text-neutral-500">{d}</span>
                  </span>
                </label>
              ))}
            </div>
          </div>
        )}
        {hasTable && roleFromFestival && rows.length > 1 && (
          <div>
            <label className={label}>金額を、お祭りでの役割で変える</label>
            <select className={input} value={f.eventId} disabled={editing} onChange={(e) => setF({ ...f, eventId: e.target.value })}>
              <option value="">役割では変えない（全員、同じ区分は同じ金額）</option>
              {eventChoices.map((ev) => (
                <option key={ev.id} value={ev.id}>
                  {ev.dateLabel}　{ev.title}
                </option>
              ))}
            </select>
            <p className="mt-1 text-[11px] leading-relaxed text-neutral-400">
              お祭りを選ぶと、そのお祭りで「参加」「調整中」にした人の役割（踊り子・サポートなど）で金額が決まります。役割で変えないなら、このままにしてください。
            </p>
          </div>
        )}
        <div>
          <label className={label}>{isOther ? "内容（自由に書けます）" : "名前"}</label>
          <input
            className={input}
            value={f.title}
            maxLength={80}
            placeholder={isOther ? "例: 合宿の交通費" : "例: 2027年度 年会費"}
            onChange={(e) => setF({ ...f, title: e.target.value })}
          />
        </div>
        <div>
          <label className={label}>期限（なければ空のまま）</label>
          <input type="date" className={input} value={f.dueDate} onChange={(e) => setF({ ...f, dueDate: e.target.value })} />
        </div>
        <div>
          <label className={label}>振込先・お支払い方法の案内（メンバーにそのまま見えます）</label>
          <textarea
            className={input}
            rows={3}
            maxLength={600}
            value={f.paymentInfo}
            placeholder={"例: ○○銀行 ○○支店 普通 1234567 ○○○○\nPayPay: ○○○○"}
            onChange={(e) => setF({ ...f, paymentInfo: e.target.value })}
          />
        </div>
      </section>

      {hasTable && (
      <section className="space-y-2 rounded-2xl border border-neutral-200 bg-white p-4 shadow-sm">
        <h2 className="text-sm font-bold text-neutral-800">金額のきまり（円）</h2>
        <p className="text-[11px] leading-relaxed text-neutral-400">
          {rows.length > 1 ? "役割と区分ごとの金額です。" : "区分ごとの金額です。"}空欄の組み合わせは、0円ではなく「金額のきまりにありません」と表示されます。
        </p>
        <div className="-mx-1 overflow-x-auto px-1">
          <table className="w-full min-w-[540px] border-collapse text-xs">
            <thead>
              <tr>
                <th className="py-1 pr-2 text-left font-semibold text-neutral-500"></th>
                {feeCategoryColumns().map((c) => (
                  <th key={c.value} className="px-1 py-1 text-center font-semibold text-neutral-500">
                    {c.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.key}>
                  <td className="whitespace-nowrap py-1 pr-2 align-middle font-semibold text-neutral-700">{r.label}</td>
                  {feeCategoryColumns().map((c) => (
                    <td key={c.value} className="px-1 py-1">
                      <input
                        inputMode="numeric"
                        className="w-full rounded-md border border-neutral-300 px-1.5 py-2 text-right text-sm outline-none focus:border-orange-400"
                        value={prices[r.key]?.[c.value] ?? ""}
                        placeholder="—"
                        aria-label={`${r.label} ${c.label}`}
                        onChange={(e) => setPrice(r.key, c.value, e.target.value)}
                      />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {rows.length > 1 && (
          <p className="text-[11px] text-neutral-400">
            「{rows.find((r) => r.key === NO_ROLE_KEY)?.label}」の行は、役割が表にない人の金額に使います。
          </p>
        )}
      </section>
      )}

      {!editing && members.length > 0 && (individual || f.kind !== "OTHER") && (
        <section className="space-y-2 rounded-2xl border border-neutral-200 bg-white p-4 shadow-sm">
          <h2 className="text-sm font-bold text-neutral-800">{individual ? "請求する人と金額" : "金額を人ごとに変えたい人"}</h2>
          <p className="text-[11px] leading-relaxed text-neutral-400">
            {individual
              ? "請求したい人にチェックを入れて、金額を入れてください。チェックのない人には請求しません。"
              : "表の金額と違う金額にしたい人だけ、チェックを入れて金額を入れてください。使わなくても作れます。"}
          </p>
          <div className="max-h-72 space-y-1 overflow-y-auto rounded-xl border border-neutral-200 p-2">
            {members.map((m) => {
              const on = m.id in picked;
              return (
                <div key={m.id} className="flex items-center gap-2 px-1 py-1">
                  <label className="flex min-w-0 flex-1 items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      className="h-4 w-4 shrink-0"
                      checked={on}
                      onChange={(e) =>
                        setPicked((p) => {
                          const n = { ...p };
                          if (e.target.checked) n[m.id] = "";
                          else delete n[m.id];
                          return n;
                        })
                      }
                    />
                    <span className="truncate">{m.name}</span>
                  </label>
                  {on && (
                    <input
                      inputMode="numeric"
                      className="w-24 shrink-0 rounded-md border border-neutral-300 px-2 py-1.5 text-right text-sm outline-none focus:border-orange-400"
                      placeholder={individual ? "金額" : "自動"}
                      aria-label={`${m.name}の金額`}
                      value={picked[m.id]}
                      onChange={(e) => setPicked((p) => ({ ...p, [m.id]: e.target.value.replace(/[^\d]/g, "") }))}
                    />
                  )}
                </div>
              );
            })}
          </div>
          {Object.keys(picked).length > 0 && <p className="text-[11px] text-neutral-500">{Object.keys(picked).length}人を選んでいます</p>}
        </section>
      )}

      {(f.kind === "FESTIVAL" || hasEvent) && (
        <section className="space-y-3 rounded-2xl border border-neutral-200 bg-white p-4 shadow-sm">
          <h2 className="text-sm font-bold text-neutral-800">加える・引くもの</h2>
          {f.kind === "FESTIVAL" && (
            <div>
              <label className={label}>2日間以上のお祭りで、片日だけ参加の人</label>
              <div className="flex gap-2">
                <select className={`${inputBase} w-28 shrink-0`} value={partialSign} onChange={(e) => setPartialSign(e.target.value as "minus" | "plus")}>
                  <option value="minus">引く</option>
                  <option value="plus">加える</option>
                </select>
                <input inputMode="numeric" className={`${inputBase} min-w-0 flex-1`} placeholder="0" value={partialAbs} onChange={(e) => setPartialAbs(e.target.value.replace(/[^\d]/g, ""))} />
              </div>
            </div>
          )}
          <div>
            <label className={label}>宿泊ありの人に加える金額</label>
            <input inputMode="numeric" className={input} placeholder="0" value={lodging} onChange={(e) => setLodging(e.target.value.replace(/[^\d]/g, ""))} />
          </div>
          {Number(lodging || 0) > 0 && (
            <div>
              <label className={label}>「宿泊する」にあたるアンケートの選択肢</label>
              <select className={input} value={f.lodgingOptionId} onChange={(e) => setF({ ...f, lodgingOptionId: e.target.value })}>
                <option value="">選んでください</option>
                {surveyChoices.map((s) => (
                  <optgroup key={s.question + s.surveyTitle} label={`${s.surveyTitle}：${s.question}`}>
                    {s.options.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.label}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
              {surveyChoices.length === 0 && (
                <p className="mt-1 text-[11px] leading-relaxed text-amber-700">
                  この予定に紐づくアンケート（選択式の質問）がまだありません。管理者に、宿泊を聞くアンケートを作ってもらってください。
                </p>
              )}
              <p className="mt-1 text-[11px] leading-relaxed text-neutral-400">答えた人だけに加えます。まだ答えていない人は加えず、あとで「金額を計算し直す」で反映できます。</p>
            </div>
          )}
        </section>
      )}

      {error && <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">{error}</p>}
      <button type="submit" disabled={busy} className="w-full rounded-xl bg-orange-600 px-4 py-3 text-sm font-bold text-white shadow-sm disabled:opacity-50">
        {busy ? "保存中…" : editing ? "保存して、金額を計算し直す" : "金額を計算して、一覧を作る"}
      </button>
      {editing && (
        <p className="text-[11px] leading-relaxed text-neutral-400">
          計算し直すのは「未払い」で、金額を手で直していない人だけです。支払い済みの人の金額は変わりません。
        </p>
      )}
    </form>
  );
}
