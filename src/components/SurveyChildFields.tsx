"use client";

import { useState } from "react";
import { SurveyAnswerFields, type SurveyFieldQuestion } from "@/components/SurveyAnswerFields";
import { childFieldPrefix } from "@/lib/surveyCondition";

/** お子さん1人分の回答欄。「○○さんの分も回答する」にチェックを入れたときだけ出す */
export function SurveyChildFields({
  child,
  questions,
  answered,
}: {
  child: { id: string; displayName: string };
  questions: SurveyFieldQuestion[];
  answered: boolean;
}) {
  const [on, setOn] = useState(answered);
  return (
    <div className="space-y-3">
      {/* 画面に出したお子さん。チェックを外して送ったときに、その子の回答を取り消すために使う */}
      <input type="hidden" name="shownChildren" value={child.id} />
      <label className="flex cursor-pointer items-center gap-2.5 rounded-2xl border border-sky-200 bg-sky-50 px-4 py-3.5 text-sm font-bold text-sky-900">
        <input
          type="checkbox"
          name="answerChildren"
          value={child.id}
          checked={on}
          onChange={(e) => setOn(e.target.checked)}
          className="h-4 w-4 shrink-0 accent-sky-600"
        />
        <span className="min-w-0 break-words">👪 {child.displayName}さんの分も回答する</span>
      </label>
      {answered && !on && (
        <p className="px-1 text-xs font-semibold text-amber-700">
          このまま送信すると、{child.displayName}さんの回答は取り消されます。
        </p>
      )}
      {/* チェックを外している間は disabled にして、必須のチェックにも送信にも含めない（書きかけの内容は残る） */}
      <fieldset disabled={!on} hidden={!on} className="min-w-0 space-y-3 border-l-4 border-sky-200 pl-3">
        <legend className="sr-only">{child.displayName}さんの回答</legend>
        <SurveyAnswerFields questions={questions} prefix={childFieldPrefix(child.id)} />
      </fieldset>
    </div>
  );
}
