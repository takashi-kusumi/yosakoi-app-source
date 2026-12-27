"use client";

import { useState } from "react";
import type { ShowIf } from "@/lib/surveyCondition";
import { SURVEY_QUESTION_TYPE_OPTIONS, type SurveyQuestionType } from "@/lib/labels";

type BuilderQuestion = {
  clientId: string;
  type: SurveyQuestionType;
  questionText: string;
  required: boolean;
  options: string[];
  /** この質問を出す条件。元の質問は、削除で番号がずれないよう clientId で持つ */
  showIf: { sourceId: string; option: number } | null;
};

let clientIdSeq = 0;
function newClientId() {
  clientIdSeq += 1;
  return `q${Date.now()}_${clientIdSeq}`;
}

function emptyQuestion(): BuilderQuestion {
  return { clientId: newClientId(), type: "TEXT", questionText: "", required: true, options: [], showIf: null };
}

export function SurveyQuestionBuilder({
  fieldName,
  initialQuestions,
}: {
  fieldName: string;
  initialQuestions?: {
    type: SurveyQuestionType;
    questionText: string;
    required: boolean;
    options: string[];
    showIf: ShowIf | null;
  }[];
}) {
  const [questions, setQuestions] = useState<BuilderQuestion[]>(() => {
    if (initialQuestions && initialQuestions.length > 0) {
      const ids = initialQuestions.map(() => newClientId());
      return initialQuestions.map((q, i) => ({
        ...q,
        clientId: ids[i],
        showIf: q.showIf ? { sourceId: ids[q.showIf.question], option: q.showIf.option } : null,
      }));
    }
    return [emptyQuestion()];
  });

  /** 条件の元になっている質問が変わったとき、それを使っている条件を直す（next が null なら条件を外す） */
  function fixConditions(qs: BuilderQuestion[], sourceId: string, next: (option: number) => number | null) {
    return qs.map((q) => {
      if (q.showIf?.sourceId !== sourceId) return q;
      const option = next(q.showIf.option);
      return { ...q, showIf: option === null ? null : { sourceId, option } };
    });
  }

  function updateQuestion(clientId: string, patch: Partial<BuilderQuestion>) {
    setQuestions((qs) => qs.map((q) => (q.clientId === clientId ? { ...q, ...patch } : q)));
  }

  function removeQuestion(clientId: string) {
    setQuestions((qs) =>
      qs.length <= 1 ? qs : fixConditions(qs.filter((q) => q.clientId !== clientId), clientId, () => null)
    );
  }

  function addQuestion() {
    setQuestions((qs) => [...qs, emptyQuestion()]);
  }

  function addOption(clientId: string) {
    setQuestions((qs) =>
      qs.map((q) => (q.clientId === clientId ? { ...q, options: [...q.options, ""] } : q))
    );
  }

  function updateOption(clientId: string, index: number, value: string) {
    setQuestions((qs) =>
      qs.map((q) =>
        q.clientId === clientId
          ? { ...q, options: q.options.map((o, i) => (i === index ? value : o)) }
          : q
      )
    );
  }

  function removeOption(clientId: string, index: number) {
    setQuestions((qs) =>
      fixConditions(
        qs.map((q) => (q.clientId === clientId ? { ...q, options: q.options.filter((_, i) => i !== index) } : q)),
        clientId,
        (option) => (option === index ? null : option > index ? option - 1 : option)
      )
    );
  }

  function changeType(q: BuilderQuestion, type: SurveyQuestionType) {
    setQuestions((qs) => {
      const next = qs.map((x) =>
        x.clientId === q.clientId
          ? { ...x, type, options: type === "TEXT" ? [] : x.options.length ? x.options : ["", ""] }
          : x
      );
      // 条件に使えるのは「1つ選ぶ」質問だけ
      return type === "SINGLE" ? next : fixConditions(next, q.clientId, () => null);
    });
  }

  const serialized = questions.map(({ clientId, showIf, ...rest }) => {
    void clientId;
    const question = showIf ? questions.findIndex((q) => q.clientId === showIf.sourceId) : -1;
    return { ...rest, showIf: showIf && question >= 0 ? { question, option: showIf.option } : null };
  });

  /** この質問より前にある「1つ選ぶ」質問の、入力済みの選択肢 */
  const conditionSources = (qIndex: number) =>
    questions
      .slice(0, qIndex)
      .map((q, i) => ({ q, number: i + 1 }))
      .filter(({ q }) => q.type === "SINGLE" && q.options.some((o) => o.trim()));

  return (
    <div className="space-y-3">
      <input type="hidden" name={fieldName} value={JSON.stringify(serialized)} readOnly />

      {questions.map((q, qIndex) => (
        <div key={q.clientId} className="space-y-3 rounded-xl border border-neutral-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-neutral-500">質問 {qIndex + 1}</p>
            {questions.length > 1 && (
              <button
                type="button"
                onClick={() => removeQuestion(q.clientId)}
                className="text-xs font-semibold text-red-500"
              >
                この質問を削除
              </button>
            )}
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-neutral-600">質問内容</label>
            <input
              type="text"
              value={q.questionText}
              onChange={(e) => updateQuestion(q.clientId, { questionText: e.target.value })}
              placeholder="例: 次回の練習、参加できますか？"
              className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="flex items-center gap-4">
            <div className="flex-1">
              <label className="mb-1 block text-xs font-semibold text-neutral-600">回答形式</label>
              <select
                value={q.type}
                onChange={(e) => changeType(q, e.target.value as SurveyQuestionType)}
                className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
              >
                {SURVEY_QUESTION_TYPE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
            <label className="flex shrink-0 items-center gap-1.5 pt-4 text-xs text-neutral-600">
              <input
                type="checkbox"
                checked={q.required}
                onChange={(e) => updateQuestion(q.clientId, { required: e.target.checked })}
                className="h-4 w-4"
              />
              回答必須
            </label>
          </div>

          {q.type !== "TEXT" && (
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-neutral-600">選択肢</label>
              {q.options.map((opt, optIndex) => (
                <div key={optIndex} className="flex items-center gap-2">
                  <input
                    type="text"
                    value={opt}
                    onChange={(e) => updateOption(q.clientId, optIndex, e.target.value)}
                    placeholder={`選択肢 ${optIndex + 1}`}
                    className="flex-1 rounded-lg border border-neutral-300 px-3 py-2 text-sm"
                  />
                  {q.options.length > 2 && (
                    <button
                      type="button"
                      onClick={() => removeOption(q.clientId, optIndex)}
                      className="shrink-0 text-xs font-semibold text-neutral-400"
                    >
                      削除
                    </button>
                  )}
                </div>
              ))}
              <button
                type="button"
                onClick={() => addOption(q.clientId)}
                className="text-xs font-semibold text-orange-600"
              >
                ＋ 選択肢を追加
              </button>
            </div>
          )}

          {(q.showIf || conditionSources(qIndex).length > 0) && (
            <div>
              <label className="mb-1 block text-xs font-semibold text-neutral-600">この質問を出す人</label>
              <select
                aria-label={`質問${qIndex + 1}を出す人`}
                value={q.showIf ? `${q.showIf.sourceId}:${q.showIf.option}` : ""}
                onChange={(e) => {
                  const [sourceId, option] = e.target.value.split(":");
                  updateQuestion(q.clientId, { showIf: sourceId ? { sourceId, option: Number(option) } : null });
                }}
                className={`w-full rounded-lg border px-3 py-2 text-sm ${
                  q.showIf ? "border-sky-300 bg-sky-50 text-sky-900" : "border-neutral-300"
                }`}
              >
                <option value="">全員</option>
                {conditionSources(qIndex).map(({ q: source, number }) => (
                  <optgroup key={source.clientId} label={`質問${number}: ${source.questionText || "（質問内容が未入力）"}`}>
                    {source.options.map((o, i) =>
                      o.trim() || (q.showIf?.sourceId === source.clientId && q.showIf.option === i) ? (
                        <option key={i} value={`${source.clientId}:${i}`}>
                          質問{number}で「{o.trim() || "（空欄）"}」と答えた人だけ
                        </option>
                      ) : null
                    )}
                  </optgroup>
                ))}
              </select>
            </div>
          )}
        </div>
      ))}

      <button
        type="button"
        onClick={addQuestion}
        className="w-full rounded-xl border border-dashed border-orange-300 bg-orange-50 py-2.5 text-sm font-semibold text-orange-700"
      >
        ＋ 質問を追加
      </button>
    </div>
  );
}
