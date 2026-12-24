"use client";

import { useState } from "react";
import { Card } from "@/components/ui";
import { visibleQuestions } from "@/lib/surveyCondition";

const inputClass =
  "w-full rounded-xl border border-neutral-300 px-3 py-2.5 text-sm focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-100";
const choiceClass =
  "flex cursor-pointer items-center gap-2.5 rounded-xl border border-neutral-200 px-3 py-2.5 text-sm text-neutral-700 has-[:checked]:border-orange-400 has-[:checked]:bg-orange-50";

export type SurveyFieldQuestion = {
  id: string;
  type: "TEXT" | "SINGLE" | "MULTI";
  questionText: string;
  required: boolean;
  showIfOptionId: string | null;
  options: { id: string; label: string }[];
  answer: { textAnswer: string | null; optionIds: string[] } | null;
};

/** アンケートの回答欄。条件つきの質問は、条件に合う答えを選んだときだけ出す。prefix はお子さんの分の欄に付ける */
export function SurveyAnswerFields({ questions, prefix = "" }: { questions: SurveyFieldQuestion[]; prefix?: string }) {
  const [single, setSingle] = useState<Record<string, string[]>>(() =>
    Object.fromEntries(questions.filter((q) => q.type === "SINGLE").map((q) => [q.id, q.answer?.optionIds ?? []]))
  );
  const visible = visibleQuestions(questions, (id) => single[id] ?? []).map((q) => q.id);

  return questions.map((q) => {
    const index = visible.indexOf(q.id);
    // 隠した質問は disabled にして、必須のチェックにも送信にも含めない（書きかけの内容は残る）
    return (
      <fieldset key={q.id} disabled={index < 0} hidden={index < 0} className="min-w-0">
        <Card className="space-y-3">
          <p className="text-sm font-bold text-neutral-800">
            Q{index + 1}. {q.questionText}
            {q.required && <span className="ml-1.5 text-[11px] font-bold text-orange-600">必須</span>}
          </p>
          {q.type === "TEXT" && (
            <textarea
              name={`${prefix}q_${q.id}`}
              rows={3}
              required={q.required}
              defaultValue={q.answer?.textAnswer ?? ""}
              className={inputClass}
            />
          )}
          {q.type !== "TEXT" && (
            <div className="space-y-2">
              {q.options.map((o) => (
                <label key={o.id} className={choiceClass}>
                  <input
                    type={q.type === "SINGLE" ? "radio" : "checkbox"}
                    name={`${prefix}q_${q.id}`}
                    value={o.id}
                    required={q.type === "SINGLE" && q.required}
                    defaultChecked={q.answer?.optionIds.includes(o.id) ?? false}
                    onChange={q.type === "SINGLE" ? () => setSingle((s) => ({ ...s, [q.id]: [o.id] })) : undefined}
                    className="h-4 w-4 accent-orange-600"
                  />
                  {o.label}
                </label>
              ))}
              {q.type === "MULTI" && <p className="text-[11px] text-neutral-400">複数選べます</p>}
            </div>
          )}
        </Card>
      </fieldset>
    );
  });
}
